import { Link } from "@tanstack/react-router";
import { Fragment, type ReactNode } from "react";
import { safeChatHref } from "../lib/chat";

// A small, safe subset of Markdown: paragraphs, lists, bold and approved links. Everything is
// rendered as React text, so an answer can never inject HTML.
// Links, **bold**, *emphasis* (also shown as bold), and bold that is still being typed.
const tokens =
  /(\[[^\]]+\]\([^)\s]+\)|\*{2,3}.+?\*{2,3}|(?<![\w*])\*(?=\S)[^*]+(?<=\S)\*(?![\w*])|\*{2,3}(?=\S)[^*]+$)/g;

/** Asterisks are never shown: "5 * 3" becomes "5 × 3" and any stray ones are dropped. */
const plain = (text: string) => text.replace(/(\d\s*)\*(?=\s*\d)/g, "$1×").replace(/\\?\*/g, "");

function inline(text: string, onNavigate: () => void): ReactNode[] {
  return text.split(tokens).map((part, i) => {
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (link?.[1] && link[2]) {
      const label = plain(link[1]);
      const href = safeChatHref(link[2]);
      if (!href) return <Fragment key={i}>{label}</Fragment>;
      if (href.startsWith("/"))
        return (
          <Link key={i} to={href} onClick={onNavigate}>
            {label}
          </Link>
        );
      return (
        <a
          key={i}
          href={href}
          {...(href.startsWith("https:") && { target: "_blank", rel: "noreferrer" })}
        >
          {label}
        </a>
      );
    }
    // Split puts every match at an odd position.
    if (i % 2)
      return <strong key={i}>{inline(part.replace(/^\*+\s*|\s*\*+$/g, ""), onNavigate)}</strong>;
    return <Fragment key={i}>{plain(part)}</Fragment>;
  });
}

export function ChatText({
  text,
  streaming = false,
  onNavigate,
}: {
  text: string;
  streaming?: boolean;
  onNavigate: () => void;
}) {
  // Hold back a half-written link until the rest arrives.
  const ready = streaming ? text.replace(/\[[^\]]*(\]\(?[^)]*)?$/, "").replace(/\*+$/, "") : text;
  const blocks: { kind: "p" | "ul" | "ol"; lines: string[] }[] = [];
  let fresh = true;
  for (const raw of ready.split("\n")) {
    const line = raw.trim();
    if (!line || /^[-*_]{3,}$/.test(line)) {
      fresh = true;
      continue;
    }
    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    const number = /^\d+[.)]\s+(.*)$/.exec(line);
    const kind = bullet ? "ul" : number ? "ol" : "p";
    const content = bullet?.[1] ?? number?.[1] ?? line.replace(/^#+\s+/, "");
    const last = blocks.at(-1);
    if (last?.kind === kind && (kind !== "p" || !fresh)) last.lines.push(content);
    else blocks.push({ kind, lines: [content] });
    fresh = false;
  }
  return blocks.map((block, i) => {
    if (block.kind === "p") return <p key={i}>{inline(block.lines.join(" "), onNavigate)}</p>;
    const List = block.kind;
    return (
      <List key={i}>
        {block.lines.map((line, j) => (
          <li key={j}>{inline(line, onNavigate)}</li>
        ))}
      </List>
    );
  });
}
