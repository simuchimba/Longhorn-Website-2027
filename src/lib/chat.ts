import { z } from "zod";

export const CHAT_LIMITS = { userChars: 1000, assistantChars: 8000, messages: 13 } as const;

export const chatMessageSchema = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("user"),
    content: z.string().trim().min(1).max(CHAT_LIMITS.userChars),
  }),
  z.object({
    role: z.literal("assistant"),
    content: z.string().min(1).max(CHAT_LIMITS.assistantChars),
  }),
]);
export const chatRequestSchema = z.object({
  messages: z
    .array(chatMessageSchema)
    .min(1)
    .max(CHAT_LIMITS.messages)
    .refine((m) => m.at(-1)?.role === "user", "The last message must be a question."),
});
export type ChatMessage = z.infer<typeof chatMessageSchema>;

/** One JSON object per line, sent from /api/chat to the browser. */
export type ChatEvent = { type: "text"; text: string } | { type: "done" } | { type: "error" };

/** Keeps the latest turns within the request limit, always starting on a question. */
export function recentMessages(messages: ChatMessage[]): ChatMessage[] {
  const recent = messages.slice(-CHAT_LIMITS.messages);
  return recent.slice(
    Math.max(
      0,
      recent.findIndex((m) => m.role === "user"),
    ),
  );
}

/** Splits a byte stream into complete lines, whatever the chunk boundaries are. */
export async function* readLines(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      yield* lines;
      if (done) {
        if (buffer) yield buffer;
        return;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

/** Links in answers may only lead to this site, official Longhorn sites, email or phone. */
export function safeChatHref(href: string): string | null {
  if (/^\/(?![/\\])/.test(href)) return href;
  if (/^(mailto:[^\s?]+@longhorn-associates\.com|tel:\+?[\d]+)$/i.test(href)) return href;
  try {
    const url = new URL(href);
    const official =
      url.hostname === "longhorn-associates.com" ||
      url.hostname.endsWith(".longhorn-associates.com");
    return url.protocol === "https:" && official && !url.username ? url.href : null;
  } catch {
    return null;
  }
}
