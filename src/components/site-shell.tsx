import { getRouteApi, Link, useLocation } from "@tanstack/react-router";
import { ArrowUpRight, ChevronDown, Menu, ShieldCheck, X } from "lucide-react";
import { useEffect, useState } from "react";
import standardLogo from "../assets/logo/longhorn-associates-logo.png";
import type { Site } from "../lib/cms";
import { Lines } from "./blocks";
import { SmartLink } from "./smart-link";

const root = getRouteApi("__root__");
/** Contact details, menus and other settings from the dashboard. */
export const useSite = (): Site => root.useLoaderData();

export function Logo({ className }: { className: string }) {
  const { logo } = useSite();
  return (
    <img
      src={logo?.url ?? standardLogo}
      alt="Longhorn Associates"
      width={logo?.width ?? 722}
      height={logo?.height ?? 170}
      className={className}
    />
  );
}

export function SiteHeader() {
  const site = useSite();
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const path = useLocation({ select: (l) => l.pathname });
  useEffect(() => {
    setReady(true);
  }, []);
  useEffect(() => {
    setOpen(false);
  }, [path]);
  const here = (link: string) => link !== "/" && (path === link || path.startsWith(`${link}/`));
  return (
    <>
      {site.announcement && (
        <aside className="announcement" aria-label="Announcement">
          <p className="site-width">
            {site.announcement.text}{" "}
            {site.announcement.label && (
              <SmartLink to={site.announcement.link}>{site.announcement.label}</SmartLink>
            )}
          </p>
        </aside>
      )}
      <div className="utility-bar">
        <div className="site-width">
          <span>{site.tagline}</span>
          <a href={site.client_login_url} target="_blank" rel="noreferrer">
            Client login <ArrowUpRight size={12} />
          </a>
        </div>
      </div>
      <header className="site-header">
        <div className="site-width header-inner">
          <Link to="/" aria-label="Longhorn Associates home">
            <Logo className="brand-logo" />
          </Link>
          <nav aria-label="Main navigation" className="desktop-nav">
            {site.header.map((item, i) =>
              item.children.length ? (
                <div className="nav-dropdown" key={i}>
                  {item.link ? (
                    <SmartLink to={item.link} className={here(item.link) ? "active" : ""}>
                      {item.label} <ChevronDown size={12} />
                    </SmartLink>
                  ) : (
                    <button type="button">
                      {item.label} <ChevronDown size={12} />
                    </button>
                  )}
                  <div className="dropdown-panel">
                    {item.children.map((child, j) => (
                      <SmartLink key={j} to={child.link}>
                        {child.label}
                      </SmartLink>
                    ))}
                  </div>
                </div>
              ) : (
                <SmartLink key={i} to={item.link} className={here(item.link) ? "active" : ""}>
                  {item.label}
                </SmartLink>
              ),
            )}
          </nav>
          <div className="header-actions">
            {site.header_button_label && (
              <SmartLink to={site.header_button_link} className="button small">
                {site.header_button_label} <ArrowUpRight size={15} />
              </SmartLink>
            )}
            {ready && (
              <button
                className="menu-button"
                aria-label={open ? "Close menu" : "Open menu"}
                aria-expanded={open}
                onClick={() => setOpen(!open)}
              >
                {open ? <X /> : <Menu />}
              </button>
            )}
          </div>
        </div>
        {open && (
          <nav className="mobile-nav" aria-label="Mobile navigation">
            {site.header.map((item, i) => (
              <div key={i}>
                <SmartLink to={item.link}>{item.label}</SmartLink>
                {item.children
                  .filter((child) => child.link !== item.link)
                  .map((child, j) => (
                    <SmartLink key={j} to={child.link} className="nested">
                      {child.label}
                    </SmartLink>
                  ))}
              </div>
            ))}
          </nav>
        )}
      </header>
    </>
  );
}

export function SiteFooter() {
  const site = useSite();
  const social = [
    ["LinkedIn", site.linkedin],
    ["Facebook", site.facebook],
    ["X", site.x],
    ["WhatsApp", site.whatsapp && `https://wa.me/${site.whatsapp.replace(/\D/g, "")}`],
  ].filter((s): s is [string, string] => !!s[1]);
  return (
    <footer className="site-footer">
      <div className="site-width">
        <div className="footer-top">
          <div>
            <span className="eyebrow">{site.footer_eyebrow}</span>
            <h2>
              <Lines text={site.footer_heading} />
            </h2>
          </div>
          {site.footer_button_label && (
            <SmartLink to={site.footer_button_link} className="button light">
              {site.footer_button_label} <ArrowUpRight size={18} />
            </SmartLink>
          )}
        </div>
        <div className="footer-grid">
          <div>
            <Logo className="footer-logo" />
            <p>
              <Lines text={site.footer_about} />
            </p>
          </div>
          {site.footer.map((column, i) => (
            <div key={i}>
              <h3>{column.label}</h3>
              {column.children.map((child, j) => (
                <SmartLink key={j} to={child.link}>
                  {child.label}
                </SmartLink>
              ))}
            </div>
          ))}
          <div>
            <h3>Let’s connect</h3>
            <a href={`mailto:${site.email}`}>{site.email}</a>
            <a href={`tel:${site.phone.replaceAll(" ", "")}`}>{site.phone}</a>
            <Link to="/contact">
              Find a branch <ArrowUpRight size={13} />
            </Link>
            {social.map(([name, link]) => (
              <a key={name} href={link} target="_blank" rel="noreferrer">
                {name}
              </a>
            ))}
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Longhorn Associates. All rights reserved.</span>
          {site.regulator_note && (
            <span>
              <ShieldCheck size={14} /> {site.regulator_note}
            </span>
          )}
        </div>
        {site.risk_note && <p className="risk-note">{site.risk_note}</p>}
      </div>
    </footer>
  );
}
