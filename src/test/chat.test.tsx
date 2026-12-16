import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChatText } from "@/components/chat-text";
import {
  chatRequestSchema,
  readLines,
  recentMessages,
  safeChatHref,
  type ChatMessage,
} from "@/lib/chat";
import { chatInstructions } from "@/lib/chat-knowledge.server";
import { Route } from "@/routes/api.chat";

type Handler = (ctx: { request: Request }) => Promise<Response>;
const post = (body: unknown, headers: Record<string, string> = {}) => {
  const options = Route.options as unknown as { server: { handlers: { POST: Handler } } };
  return options.server.handlers.POST({
    request: new Request("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify(body),
      headers,
    }),
  });
};
const question = { messages: [{ role: "user", content: "Hi" }] };

describe("chat API", () => {
  beforeEach(() => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  it("explains when the key is missing", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const res = await post(question);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ code: "not_configured" });
  });
  it("rejects other websites and malformed conversations", async () => {
    expect((await post(question, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await post({ messages: [{ role: "system", content: "x" }] })).status).toBe(400);
    expect((await post({ messages: [{ role: "user", content: "x".repeat(1001) }] })).status).toBe(
      400,
    );
  });
  it("streams text without exposing the key", async () => {
    const sse = ["Hel", "lo"]
      .map((delta) => `data: ${JSON.stringify({ type: "response.output_text.delta", delta })}\n\n`)
      .join("");
    const call = vi.fn(async () => new Response(`${sse}data: {"type":"response.completed"}\n\n`));
    vi.stubGlobal("fetch", call);
    const text = await (await post(question, { "x-forwarded-for": "1.1.1.1" })).text();
    expect(
      text
        .trim()
        .split("\n")
        .map((l) => JSON.parse(l)),
    ).toEqual([{ type: "text", text: "Hel" }, { type: "text", text: "lo" }, { type: "done" }]);
    expect(text).not.toContain("sk-test");
  });
  it("reports a rejected key and limits repeated requests", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 401 })),
    );
    const from = { "x-forwarded-for": "2.2.2.2" };
    expect(await (await post(question, from)).json()).toEqual({ code: "bad_key" });
    for (let i = 0; i < 19; i++) await post(question, from);
    expect((await post(question, from)).status).toBe(429);
  });
});

describe("chat helpers", () => {
  it("only allows links to Longhorn", () => {
    expect(safeChatHref("/funds/education")).toBe("/funds/education");
    expect(safeChatHref("https://longsmart.longhorn-associates.com/web/login")).toBeTruthy();
    for (const bad of [
      "//evil.com",
      "/\\evil.com",
      "javascript:alert(1)",
      "https://longhorn-associates.com.evil.com",
      "http://longhorn-associates.com",
    ])
      expect(safeChatHref(bad)).toBeNull();
  });
  it("renders answers as text, never HTML", () => {
    const { container } = render(
      <ChatText
        text={"**Bold** <img src=x>\n- one\n- two\n\n[Bad](https://evil.com)"}
        onNavigate={() => {}}
      />,
    );
    expect(container.querySelector("img, a")).toBeNull();
    expect(screen.getByText("Bold").tagName).toBe("STRONG");
    expect(container.querySelectorAll("li")).toHaveLength(2);
  });
  it.each([
    ["**Fees:** 2%", "Fees: 2%", "Fees:"],
    ["***Both*** here", "Both here", "Both"],
    ["an *important* note", "an important note", "important"],
    ["** Spaced ** label", "Spaced label", "Spaced"],
    ["* **Education Fund**: save", "Education Fund: save", "Education Fund"],
    ["**[Our team](/contact)**", "Our team", "Our team"],
    ["Open **never closed", "Open never closed", "never closed"],
    ["5 * 3 and 4*2", "5 × 3 and 4×2", undefined],
    ["stray ** marks*", "stray  marks", undefined],
    ["One\n\n***\n\nTwo", "OneTwo", undefined],
  ])("shows %j without asterisks", (source, shown, bold) => {
    // The link only needs a router for navigation, so check it through an official address.
    const text = source.replace("/contact", "https://longhorn-associates.com/contact");
    const { container } = render(<ChatText text={text} onNavigate={() => {}} />);
    expect(container.textContent).toBe(shown);
    expect(container.querySelector("strong")?.textContent).toBe(bold);
  });
  it("never flashes an asterisk while an answer is being typed", () => {
    const answer =
      "Our **Education Fund** is *popular*.\n\n* **Minimum:** K100\n* **Risk:** Moderate";
    for (let n = 1; n <= answer.length; n++) {
      const { container, unmount } = render(
        <ChatText text={answer.slice(0, n)} streaming onNavigate={() => {}} />,
      );
      expect(container.textContent).not.toContain("*");
      unmount();
    }
  });
  it("keeps long conversations within the request limit", () => {
    const long: ChatMessage[] = Array.from({ length: 41 }, (_, i) => ({
      role: i % 2 ? "assistant" : "user",
      content: `${i}`,
    }));
    expect(chatRequestSchema.safeParse({ messages: recentMessages(long) }).success).toBe(true);
  });
  it("joins characters split across chunks", async () => {
    const bytes = new TextEncoder().encode("a’b\nc");
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        bytes.forEach((b) => c.enqueue(new Uint8Array([b])));
        c.close();
      },
    });
    const out: string[] = [];
    for await (const line of readLines(body)) out.push(line);
    expect(out).toEqual(["a’b", "c"]);
  });
  it("knows every published fund", async () => {
    const text = await chatInstructions();
    expect(text).toContain("/funds/multi-asset");
    expect(text).toContain("Multi Asset Fund");
    expect(text).not.toContain("undefined");
  });
});
