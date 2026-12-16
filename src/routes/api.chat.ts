import { createFileRoute } from "@tanstack/react-router";
import { chatRequestSchema, readLines, type ChatEvent } from "../lib/chat";
import { chatInstructions } from "../lib/chat-knowledge.server";
import { visitorAddress } from "../lib/visitor.server";

const MAX_BODY = 80_000;
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 20;

// Held in memory, so each server instance counts separately. It slows casual abuse; the monthly
// budget in the OpenAI dashboard is the real spending limit.
const visits = new Map<string, number[]>();
function rateLimited(request: Request) {
  const key = visitorAddress(request);
  const now = Date.now();
  if (visits.size > 5000)
    for (const [k, times] of visits) if (now - (times.at(-1) ?? 0) > WINDOW_MS) visits.delete(k);
  const recent = (visits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) return true;
  visits.set(key, [...recent, now]);
  return false;
}

type Failure = "invalid" | "busy" | "not_configured" | "bad_key" | "no_credit" | "unavailable";
const fail = (code: Failure, status: number) =>
  Response.json({ code }, { status, headers: { "cache-control": "no-store" } });

async function reply(request: Request): Promise<Response> {
  // Other websites must not be able to spend this site's OpenAI credit from a visitor's browser.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return fail("invalid", 403);

  const raw = await request.text();
  if (raw.length > MAX_BODY) return fail("invalid", 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail("invalid", 400);
  }
  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) return fail("invalid", 400);

  const key = process.env["OPENAI_API_KEY"]?.trim();
  if (!key) {
    console.error("[chat] OPENAI_API_KEY is missing. Add it to .env, or to the host's secrets.");
    return fail("not_configured", 503);
  }
  if (rateLimited(request)) return fail("busy", 429);

  const base = process.env["OPENAI_BASE_URL"]?.trim() || "https://api.openai.com/v1";
  let upstream: Response;
  try {
    upstream = await fetch(`${base}/responses`, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: process.env["OPENAI_MODEL"]?.trim() || "gpt-6-luna",
        instructions: await chatInstructions(),
        input: parsed.data.messages,
        reasoning: { effort: "low" },
        max_output_tokens: 2000,
        store: false,
        stream: true,
      }),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(60_000)]),
    });
  } catch (error) {
    console.error("[chat] Could not reach OpenAI:", error);
    return fail("unavailable", 502);
  }
  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => "");
    console.error(`[chat] OpenAI answered ${upstream.status}: ${detail.slice(0, 500)}`);
    if (upstream.status === 401) return fail("bad_key", 503);
    if (detail.includes("insufficient_quota")) return fail("no_credit", 503);
    return upstream.status === 429 ? fail("busy", 429) : fail("unavailable", 502);
  }

  const source = upstream.body;
  const encoder = new TextEncoder();
  const lines = readLines(source);
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ChatEvent) =>
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      let finished = false;
      try {
        for await (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (!data || data === "[DONE]") continue;
          const event = JSON.parse(data) as { type?: string; delta?: string };
          if (
            (event.type === "response.output_text.delta" ||
              event.type === "response.refusal.delta") &&
            event.delta
          )
            send({ type: "text", text: event.delta });
          else if (event.type === "response.completed" || event.type === "response.incomplete")
            finished = true;
          else if (event.type === "response.failed" || event.type === "error")
            console.error("[chat] OpenAI stream failed:", data.slice(0, 500));
        }
        send({ type: finished ? "done" : "error" });
        controller.close();
      } catch (error) {
        if (request.signal.aborted) return;
        console.error("[chat] Stream interrupted:", error);
        try {
          send({ type: "error" });
          controller.close();
        } catch {
          // The visitor has already left.
        }
      }
    },
    async cancel() {
      await lines.return(undefined).catch(() => {});
    },
  });
  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store, no-transform",
      "x-accel-buffering": "no",
    },
  });
}

export const Route = createFileRoute("/api/chat")({
  server: { handlers: { POST: ({ request }) => reply(request) } },
});
