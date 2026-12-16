import { Link, useRouter } from "@tanstack/react-router";
import type { MouseEvent, ReactNode } from "react";

/** A link typed in the dashboard: a page on this site, another site, an email or a phone number. */
export function SmartLink({
  to,
  className,
  newTab = false,
  children,
}: {
  to: string;
  className?: string;
  newTab?: boolean;
  children: ReactNode;
}) {
  if (!to) return <span className={className}>{children}</span>;
  if (/^\/(?!\/)[^?#]*$/.test(to) && !newTab)
    return (
      <Link to={to} className={className}>
        {children}
      </Link>
    );
  const away = newTab || /^https?:/i.test(to);
  return (
    <a href={to} className={className} {...(away && { target: "_blank", rel: "noreferrer" })}>
      {children}
    </a>
  );
}

/** Text written in the dashboard's editor. The server has already removed anything unsafe. */
export function Html({ html, className }: { html: string; className?: string }) {
  const router = useRouter();
  if (!html) return null;
  function follow(event: MouseEvent<HTMLDivElement>) {
    const link = (event.target as HTMLElement).closest("a");
    const href = link?.getAttribute("href");
    if (!href || !/^\/(?!\/)/.test(href) || event.defaultPrevented) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    router.history.push(href);
  }
  return <div className={className} onClick={follow} dangerouslySetInnerHTML={{ __html: html }} />;
}
