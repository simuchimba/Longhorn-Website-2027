import { ArrowUp, MessageCircle, Phone, RotateCcw, Square, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  CHAT_LIMITS,
  chatMessageSchema,
  readLines,
  recentMessages,
  type ChatEvent,
  type ChatMessage,
} from "../lib/chat";
import type { Site } from "../lib/cms";
import { ChatText } from "./chat-text";
import { Logo, useSite } from "./site-shell";

const STORE = "longhorn-chat";
const generalError = "I couldn’t answer just now. Please try again, or contact our team.";
const errors: Record<string, string> = {
  busy: "You’ve sent a lot of questions in a short time. Please wait a few minutes and try again.",
  invalid: "That message couldn’t be sent. Start a new chat and try again.",
};
// Shown only while developing, so setup problems are easy to spot. Visitors see generalError.
const setupErrors: Record<string, string> = {
  not_configured: "Setup: add OPENAI_API_KEY to your .env file, then restart npm run dev.",
  bad_key: "Setup: OpenAI rejected the key. Check OPENAI_API_KEY in your .env file.",
  no_credit: "Setup: this OpenAI account has no API credit. Add billing on platform.openai.com.",
};
function errorText(code: string) {
  return errors[code] ?? (import.meta.env.DEV ? setupErrors[code] : undefined) ?? generalError;
}

function loadMessages(): ChatMessage[] {
  try {
    const parsed = chatMessageSchema
      .array()
      .safeParse(JSON.parse(sessionStorage.getItem(STORE) ?? "[]"));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export function ChatAssistant({ greeting, intro, suggestions }: NonNullable<Site["assistant"]>) {
  const { phone, email } = useSite();
  const call = `tel:${phone.replaceAll(" ", "")}`;
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [answer, setAnswer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const panel = useRef<HTMLElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const request = useRef<AbortController | null>(null);
  const pinned = useRef(true);
  const busy = answer !== null;

  useEffect(() => {
    setMessages(loadMessages());
    setReady(true);
    return () => request.current?.abort();
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(STORE, JSON.stringify(messages));
    } catch {
      // Storage is blocked: the chat still works, it just won't survive a reload.
    }
  }, [messages, ready]);

  const close = useCallback((restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) requestAnimationFrame(() => launcher.current?.focus());
  }, []);
  const closeOnPhone = useCallback(() => {
    if (window.matchMedia("(max-width: 600px)").matches) close(false);
  }, [close]);

  // On phones the chat covers the page: keep it above the keyboard and hold the page still.
  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const phone = window.matchMedia("(max-width: 600px)");
    const view = window.visualViewport;
    const page = document.querySelectorAll<HTMLElement>(
      ".utility-bar, .site-header, #main-content, .site-footer",
    );
    const fit = () => {
      panel.current?.style.setProperty("--chat-height", `${view?.height ?? window.innerHeight}px`);
      panel.current?.style.setProperty("--chat-top", `${view?.offsetTop ?? 0}px`);
    };
    const cover = () => {
      document.documentElement.classList.toggle("chat-covers-page", phone.matches);
      page.forEach((el) => (el.inert = phone.matches));
      fit();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    cover();
    phone.addEventListener("change", cover);
    view?.addEventListener("resize", fit);
    view?.addEventListener("scroll", fit);
    window.addEventListener("keydown", onKey);
    return () => {
      phone.removeEventListener("change", cover);
      view?.removeEventListener("resize", fit);
      view?.removeEventListener("scroll", fit);
      window.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("chat-covers-page");
      page.forEach((el) => (el.inert = false));
    };
  }, [open, close]);

  // Follow the answer as it arrives, unless the visitor has scrolled up to read.
  useEffect(() => {
    if (messages.length && pinned.current && log.current)
      log.current.scrollTop = log.current.scrollHeight;
  }, [messages, answer, error, open]);
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [draft, open]);

  async function ask(history: ChatMessage[]) {
    const controller = new AbortController();
    request.current = controller;
    pinned.current = true;
    setMessages(history);
    setError(null);
    setAnswer("");
    let text = "";
    let problem: string | null = null;
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: recentMessages(history) }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const { code = "" } = (await response.json().catch(() => ({}))) as { code?: string };
        problem = errorText(code);
      } else {
        let finished = false;
        for await (const line of readLines(response.body)) {
          if (!line) continue;
          const event = JSON.parse(line) as ChatEvent;
          if (event.type === "text") setAnswer((text += event.text));
          else finished = event.type === "done";
        }
        if (!finished) problem = "The answer was cut short. Please try again.";
        else if (!text.trim()) problem = generalError;
      }
    } catch {
      if (!controller.signal.aborted) problem = generalError;
    }
    // "New chat" replaces the request, so a late result must not land in the new conversation.
    if (request.current !== controller) return;
    request.current = null;
    setAnswer(null);
    setError(problem);
    if (text.trim() && !problem)
      setMessages([
        ...history,
        { role: "assistant", content: text.slice(0, CHAT_LIMITS.assistantChars) },
      ]);
  }
  function send(content: string) {
    const question = content.trim();
    if (!question || busy) return;
    setDraft("");
    const last = messages.at(-1);
    // A question that failed is replaced, so it is not sent twice.
    const history = last?.role === "user" ? messages.slice(0, -1) : messages;
    input.current?.focus();
    void ask([...history, { role: "user", content: question }]);
  }
  function reset() {
    request.current?.abort();
    request.current = null;
    setMessages([]);
    setAnswer(null);
    setError(null);
    input.current?.focus();
  }

  if (!ready) return null;
  return (
    <>
      <button
        ref={launcher}
        type="button"
        className="chat-launcher"
        aria-label="Chat with Longhorn Associates"
        aria-expanded={open}
        aria-controls="longhorn-chat"
        hidden={open}
        onClick={() => setOpen(true)}
      >
        <Logo className="chat-logo" />
        <span className="chat-icon">
          <MessageCircle size={22} aria-hidden="true" />
        </span>
      </button>
      {open && (
        <section
          ref={panel}
          id="longhorn-chat"
          className="chat-panel"
          role="dialog"
          aria-label="Longhorn assistant"
        >
          <header className="chat-header">
            <div>
              <Logo className="chat-logo" />
              <p>Instant answers from our AI assistant</p>
            </div>
            {messages.length > 0 && (
              <button type="button" onClick={reset} aria-label="Start a new chat" title="New chat">
                <RotateCcw size={18} />
              </button>
            )}
            <button type="button" onClick={() => close()} aria-label="Close chat" title="Close">
              <X size={21} />
            </button>
          </header>
          <div
            ref={log}
            className="chat-log"
            role="log"
            aria-busy={busy}
            tabIndex={0}
            aria-label="Conversation"
            onScroll={(e) => {
              const el = e.currentTarget;
              pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
            }}
          >
            {messages.length === 0 && (
              <div className="chat-welcome">
                <h3>{greeting}</h3>
                {intro && <p>{intro}</p>}
                <ul>
                  {suggestions.map((question) => (
                    <li key={question}>
                      <button type="button" onClick={() => send(question)}>
                        {question}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {messages.map((message, i) => (
              <div key={i} className={`chat-message ${message.role}`}>
                <span className="sr-only">
                  {message.role === "user" ? "You said:" : "Assistant:"}
                </span>
                {message.role === "user" ? (
                  message.content
                ) : (
                  <ChatText text={message.content} onNavigate={closeOnPhone} />
                )}
              </div>
            ))}
            {busy && (
              <div className="chat-message assistant">
                {answer ? (
                  <ChatText text={answer} streaming onNavigate={closeOnPhone} />
                ) : (
                  <span className="chat-thinking">
                    <i />
                    <i />
                    <i />
                    <span className="sr-only">Writing an answer</span>
                  </span>
                )}
              </div>
            )}
            {error && (
              <div className="chat-error" role="alert">
                <p>{error}</p>
                {messages.at(-1)?.role === "user" && (
                  <button type="button" onClick={() => void ask(messages)}>
                    Try again
                  </button>
                )}
                <a href={call}>Call us</a>
                <a href={`mailto:${email}`}>Email us</a>
              </div>
            )}
          </div>
          <form
            className="chat-form"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              send(draft);
            }}
          >
            <div className="chat-field">
              <textarea
                ref={input}
                rows={1}
                value={draft}
                maxLength={CHAT_LIMITS.userChars}
                placeholder="Type your question"
                aria-label="Your question"
                enterKeyHint="send"
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send(draft);
                  }
                }}
              />
              {busy ? (
                <button
                  type="button"
                  onClick={() => request.current?.abort()}
                  aria-label="Stop answering"
                >
                  <Square size={14} fill="currentColor" />
                </button>
              ) : (
                <button type="submit" disabled={!draft.trim()} aria-label="Send question">
                  <ArrowUp size={20} />
                </button>
              )}
            </div>
            <p>
              General information, not financial advice. AI can make mistakes. Don’t share
              passwords, ID or bank details.
            </p>
            <a href={call}>
              <Phone size={14} /> Prefer a person? Call {phone}
            </a>
          </form>
        </section>
      )}
    </>
  );
}
