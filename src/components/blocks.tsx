import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Compass,
  Download,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { Fragment, useId, useState, type ComponentType, type ReactNode } from "react";
import city from "../assets/hero/longhorn-city.webp";
import type { ArticleCard, Block, BlockOf, BlockType, FaqGroup, Fund, Picture } from "../lib/cms";
import { BlockIcon } from "./block-icon";
import { Calculator } from "./calculator";
import { EnquiryForm } from "./enquiry-form";
import { FundCompare } from "./fund-compare";
import { useSite } from "./site-shell";
import { Html, SmartLink } from "./smart-link";

/** Keeps the line breaks an editor typed in a heading. */
export function Lines({ text }: { text: string }) {
  return text.split("\n").map((line, i) => (
    <Fragment key={i}>
      {i > 0 && <br />}
      {line}
    </Fragment>
  ));
}
function Photo({
  picture,
  className,
  lazy = true,
}: {
  picture: Picture;
  className?: string;
  lazy?: boolean;
}) {
  return (
    <img
      src={picture.url}
      alt={picture.alt}
      width={picture.width ?? undefined}
      height={picture.height ?? undefined}
      className={className}
      loading={lazy ? "lazy" : "eager"}
    />
  );
}
function Button({
  label,
  link,
  light,
  newTab,
}: {
  label: string;
  link: string;
  light?: boolean;
  newTab?: boolean;
}) {
  if (!label || !link) return null;
  return (
    <SmartLink to={link} className={`button${light ? " light" : ""}`} newTab={newTab ?? false}>
      {label} <ArrowUpRight size={17} />
    </SmartLink>
  );
}
function TextLink({ label, link }: { label: string; link: string }) {
  if (!label || !link) return null;
  return (
    <SmartLink to={link} className="text-link">
      {label} <ArrowUpRight size={17} />
    </SmartLink>
  );
}
function SectionHead({
  eyebrow,
  heading,
  children,
}: {
  eyebrow?: string;
  heading: string;
  children?: ReactNode;
}) {
  if (!eyebrow && !heading && !children) return null;
  return (
    <div className="section-heading">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        {heading && (
          <h2>
            <Lines text={heading} />
          </h2>
        )}
      </div>
      {children}
    </div>
  );
}
export function Checks({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className="checks">
      {items.map((item) => (
        <li key={item}>
          <Check size={17} />
          {item}
        </li>
      ))}
    </ul>
  );
}

function HomeHero({ block: b }: { block: BlockOf<"home_hero"> }) {
  return (
    <section className="home-hero site-width">
      <div className="hero-copy">
        {b.eyebrow && (
          <div className="eyebrow">
            <span className="red-dot" /> {b.eyebrow}
          </div>
        )}
        <h1>
          <Lines text={b.heading} /> {b.highlight && <em>{b.highlight}</em>}
        </h1>
        <p>{b.text}</p>
        <div className="hero-actions">
          <Button label={b.button_label} link={b.button_link} />
          {b.link_label && (
            <SmartLink className="text-link" to={b.link}>
              {b.link_label} <ArrowRight size={17} />
            </SmartLink>
          )}
        </div>
        {b.proof_title && (
          <div className="hero-proof">
            <span className="proof-icon">
              <ShieldCheck size={20} />
            </span>
            <div>
              <strong>{b.proof_title}</strong>
              <span>{b.proof_text}</span>
            </div>
          </div>
        )}
      </div>
      <div className="hero-visual">
        {b.image ? (
          <Photo picture={b.image} lazy={false} />
        ) : (
          <img
            src={city}
            alt="An architectural vision of a growing Zambian city at golden hour, with jacaranda trees lining the main avenue"
            width="1600"
            height="1248"
            fetchPriority="high"
          />
        )}
        {b.caption && (
          <div className="visual-caption">
            <span className="caption-dot" /> {b.caption}
          </div>
        )}
        {(b.card_line || b.card_strong) && (
          <div className="growth-card">
            <div>
              <span className="growth-icon">
                <TrendingUp size={18} />
              </span>
              <span>
                {b.card_line}
                <br />
                <strong>{b.card_strong}</strong>
              </span>
              <ArrowUpRight size={19} />
            </div>
            <div className="growth-line">
              <svg viewBox="0 0 280 52" aria-hidden="true">
                <path
                  d="M0 48 C20 47 20 42 36 43 S62 29 79 32 S107 22 124 24 S154 14 172 19 S204 6 220 10 S251 9 280 1"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                />
              </svg>
            </div>
            <span className="growth-label">{b.card_note}</span>
          </div>
        )}
        {b.image_note && (
          <div className="visual-number">
            01 <span>/ {b.image_note}</span>
          </div>
        )}
      </div>
    </section>
  );
}

function TextPanel({ block: b }: { block: BlockOf<"text_panel"> }) {
  const panel = b.panel_heading || b.panel_body || b.panel_checks.length > 0;
  return (
    <section className={`section site-width${panel ? " reading-grid" : ""}`}>
      <div className="prose">
        {b.heading && (
          <h2>
            <Lines text={b.heading} />
          </h2>
        )}
        <Html html={b.body} />
        <Checks items={b.checks} />
        <Button label={b.button_label} link={b.button_link} newTab={b.new_tab} />
        {b.note && <p className="notice">{b.note}</p>}
      </div>
      {panel && (
        <aside className="info-panel">
          {b.panel_heading && (
            <h3>
              <Lines text={b.panel_heading} />
            </h3>
          )}
          <Html html={b.panel_body} />
          <Checks items={b.panel_checks} />
          <TextLink label={b.panel_link_label} link={b.panel_link} />
        </aside>
      )}
    </section>
  );
}

export function FundCards({ funds }: { funds: Fund[] }) {
  return (
    <div className="funds-grid">
      {funds.map((fund) => (
        <Link to="/funds/$slug" params={{ slug: fund.slug }} className="fund-card" key={fund.slug}>
          <BlockIcon name={fund.icon} size={25} />
          <h3>{fund.name}</h3>
          <span>
            Explore fund <ArrowUpRight size={16} />
          </span>
        </Link>
      ))}
    </div>
  );
}

function Faqs({
  eyebrow,
  heading,
  groups,
}: {
  eyebrow: string;
  heading: string;
  groups: FaqGroup[];
}) {
  const [query, setQuery] = useState("");
  const id = useId();
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = groups
    .map((g) => ({
      ...g,
      faqs: g.faqs.filter((q) =>
        words.every((w) => `${q.question} ${q.answer}`.toLowerCase().includes(w)),
      ),
    }))
    .filter((g) => g.faqs.length);
  return (
    <section className="section site-width">
      <SectionHead eyebrow={eyebrow} heading={heading}>
        <div className="faq-search">
          <label htmlFor={id}>Search questions</label>
          <input id={id} type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </SectionHead>
      {found.map((g) => (
        <div className="faq-list" key={g.name}>
          <h3>{g.name}</h3>
          {g.faqs.map((q) => (
            <details key={q.question}>
              <summary>
                {q.question}
                <span aria-hidden="true">+</span>
              </summary>
              <p>{q.answer}</p>
            </details>
          ))}
        </div>
      ))}
      {!found.length && (
        <p role="status">No questions match. Try another word, or ask our chat assistant.</p>
      )}
    </section>
  );
}

export function ArticleCards({ articles }: { articles: ArticleCard[] }) {
  return (
    <div className="article-grid">
      {articles.map((a) => (
        <Link to="/insights/$slug" params={{ slug: a.slug }} className="article-card" key={a.slug}>
          {a.cover ? (
            <Photo picture={a.cover} />
          ) : (
            <span className="article-blank" aria-hidden="true" />
          )}
          <span className="article-meta">
            {a.category}, <time dateTime={a.date}>{longDate(a.date)}</time>
          </span>
          <h3>{a.title}</h3>
          <p>{a.excerpt}</p>
        </Link>
      ))}
    </div>
  );
}
/** Always Zambian time, so the server and the browser print the same day. */
export const longDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Africa/Lusaka" }).format(
    new Date(iso),
  );

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .filter((_, i, all) => i === 0 || i === all.length - 1)
    .join("");
const fileSize = (bytes: number) =>
  bytes > 1048576
    ? `${(bytes / 1048576).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
function videoId(url: string) {
  return /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/.exec(
    url,
  )?.[1];
}

function Branches({ block: b }: { block: BlockOf<"branches"> }) {
  const site = useSite();
  return (
    <section className="section site-width contact-grid">
      <div className="prose">
        <h2>{b.heading}</h2>
        {b.data.map((branch) => (
          <article className="branch" key={branch.name}>
            <h3>{branch.name}</h3>
            <p>{branch.address}</p>
            {branch.hours && <p>{branch.hours}</p>}
            <a href={`tel:${branch.phone.replaceAll(" ", "")}`}>{branch.phone}</a>
            {branch.email && <a href={`mailto:${branch.email}`}>{branch.email}</a>}
            {branch.map_url && (
              <a href={branch.map_url} target="_blank" rel="noreferrer">
                Open map
              </a>
            )}
          </article>
        ))}
      </div>
      <aside className="contact-panel">
        <h2>
          <Lines text={b.panel_heading} />
        </h2>
        <p>{b.panel_text}</p>
        <a href={`mailto:${site.email}`}>{site.email}</a>
        <a href={`tel:${site.phone.replaceAll(" ", "")}`}>{site.phone}</a>
        {site.whatsapp && (
          <a
            href={`https://wa.me/${site.whatsapp.replace(/\D/g, "")}`}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp us
          </a>
        )}
      </aside>
    </section>
  );
}

const views: { [T in BlockType]: ComponentType<{ block: BlockOf<T> }> } = {
  home_hero: HomeHero,
  text_panel: TextPanel,
  branches: Branches,
  cta: ({ block: b }) => (
    <section className="cta-band">
      <div className="site-width">
        <div>
          <h2>
            <Lines text={b.heading} />
          </h2>
          {b.text && <p>{b.text}</p>}
        </div>
        <Button label={b.button_label} link={b.button_link} light />
      </div>
    </section>
  ),
  rich_text: ({ block: b }) => (
    <section className="section site-width">
      <Html html={b.body} className="prose rich-text" />
    </section>
  ),
  quote: ({ block: b }) => (
    <section className="section site-width">
      <figure className="quote">
        {b.image && <Photo picture={b.image} />}
        <blockquote>{b.quote}</blockquote>
        <figcaption>
          <strong>{b.name}</strong> {b.role}
        </figcaption>
      </figure>
    </section>
  ),
  image: ({ block: b }) =>
    b.image && (
      <figure className="section site-width picture">
        <Photo picture={b.image} />
        {b.caption && <figcaption>{b.caption}</figcaption>}
      </figure>
    ),
  image_text: ({ block: b }) => (
    <section className={`section site-width picture-text ${b.side}`}>
      {b.image && <Photo picture={b.image} />}
      <div className="prose">
        <h2>
          <Lines text={b.heading} />
        </h2>
        <Html html={b.body} />
        <Button label={b.button_label} link={b.button_link} />
      </div>
    </section>
  ),
  gallery: ({ block: b }) => (
    <section className="section site-width">
      <SectionHead heading={b.heading} />
      <div className="gallery">
        {b.items.map(
          (item, i) =>
            item.image && (
              <figure key={i}>
                <Photo picture={item.image} />
                {item.caption && <figcaption>{item.caption}</figcaption>}
              </figure>
            ),
        )}
      </div>
    </section>
  ),
  video: ({ block: b }) => {
    const id = videoId(b.url);
    return (
      id && (
        <section className="section site-width">
          <SectionHead heading={b.heading} />
          <figure className="picture">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${id}`}
              title={b.heading || b.caption || "Video"}
              loading="lazy"
              allow="fullscreen; picture-in-picture"
              allowFullScreen
            />
            {b.caption && <figcaption>{b.caption}</figcaption>}
          </figure>
        </section>
      )
    );
  },
  trust_strip: ({ block: b }) => (
    <section className="trust-strip site-width">
      {b.items.map((item, i) => (
        <div key={i}>
          <BlockIcon name={item.icon} size={21} />
          <span>
            {item.line}
            <br />
            <strong>{item.strong}</strong>
          </span>
        </div>
      ))}
    </section>
  ),
  stats_band: ({ block: b }) => (
    <section className="about-band">
      <div className="site-width about-band-inner">
        <div>
          <span className="eyebrow">{b.eyebrow}</span>
          <h2>
            <Lines text={b.heading} />
          </h2>
          <p>{b.text}</p>
          <TextLink label={b.link_label} link={b.link} />
        </div>
        {b.items.map((item, i) => (
          <div className="about-stat" key={i}>
            <strong>
              {item.value}
              <span>{item.suffix}</span>
            </strong>
            <p>{item.label}</p>
          </div>
        ))}
      </div>
    </section>
  ),
  cards: ({ block: b }) => (
    <section className="section site-width">
      <SectionHead eyebrow={b.eyebrow} heading={b.heading} />
      <div className="solutions-grid">
        {b.items.map((item, i) => (
          <article className="solution-card" key={i}>
            <div className="card-top">
              <BlockIcon name={item.icon} size={28} strokeWidth={1.4} />
            </div>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
            <TextLink label={item.link_label} link={item.link} />
          </article>
        ))}
      </div>
    </section>
  ),
  steps: ({ block: b }) => (
    <section className="section site-width steps">
      {b.items.map((item, i) => (
        <div className="step" key={i}>
          <span>{String(i + 1).padStart(2, "0")}</span>
          <h3>{item.title}</h3>
          <p>{item.text}</p>
        </div>
      ))}
    </section>
  ),
  guide: ({ block: b }) => (
    <section className="section site-width next-step">
      <div>
        <span className="eyebrow">{b.eyebrow}</span>
        <h2>
          <Lines text={b.heading} />
        </h2>
        <p>{b.text}</p>
        <Button label={b.button_label} link={b.button_link} />
      </div>
      <div className="next-step-card">
        <Compass size={30} />
        <h3>
          <Lines text={b.card_heading} />
        </h3>
        {b.steps.map((step, i) => (
          <div key={i}>
            <span>{String(i + 1).padStart(2, "0")}</span>
            <p>{step}</p>
          </div>
        ))}
        <TextLink label={b.link_label} link={b.link} />
      </div>
    </section>
  ),
  portal_cards: ({ block: b }) => (
    <section className="section site-width">
      <div className="portal-cards">
        {b.items.map((item, i) => (
          <article className="info-panel" key={i}>
            {item.eyebrow && <span className="eyebrow">{item.eyebrow}</span>}
            <h3 className="mt-5">{item.title}</h3>
            <p>{item.text}</p>
            <Button label={item.button_label} link={item.button_link} />
          </article>
        ))}
      </div>
      {b.note && <p className="notice">{b.note}</p>}
    </section>
  ),
  solutions: ({ block: b }) => (
    <section className="section site-width">
      <SectionHead eyebrow={b.eyebrow} heading={b.heading}>
        {(b.text || b.link_label) && (
          <div className="section-side">
            <p>{b.text}</p>
            <TextLink label={b.link_label} link={b.link} />
          </div>
        )}
      </SectionHead>
      <div className="solutions-grid">
        {b.data.map((s, i) => (
          <Link
            className="solution-card"
            key={s.slug}
            to="/products/$slug"
            params={{ slug: s.slug }}
          >
            <div className="card-top">
              <BlockIcon name={s.icon} size={28} strokeWidth={1.4} />
              <span>{String(i + 1).padStart(2, "0")}</span>
            </div>
            <h3>{s.title}</h3>
            <p>{b.compact ? s.subtitle : s.paragraphs[0]}</p>
            <span className="card-link">
              Explore solution <ArrowUpRight size={17} />
            </span>
          </Link>
        ))}
      </div>
    </section>
  ),
  funds: ({ block: b }) => (
    <section className="section site-width">
      <SectionHead eyebrow={b.eyebrow} heading={b.heading} />
      <FundCards funds={b.data} />
    </section>
  ),
  fund_compare: ({ block: b }) => <FundCompare heading={b.heading} note={b.note} funds={b.data} />,
  team: ({ block: b }) => (
    <section className="section site-width">
      {b.data.map((group) => (
        <div className="team-section" key={group.name}>
          <h2>{group.name}</h2>
          <div className="team-grid">
            {group.people.map((person) => (
              <article className="team-card" key={person.name}>
                {person.photo ? (
                  <Photo picture={{ ...person.photo, alt: person.name }} />
                ) : (
                  <span className="team-initials" aria-hidden="true">
                    {initials(person.name)}
                  </span>
                )}
                <h3>{person.name}</h3>
                <span className="eyebrow">{person.designation}</span>
                {person.bio && (
                  <details>
                    <summary>Read biography</summary>
                    <p>{person.bio}</p>
                  </details>
                )}
              </article>
            ))}
          </div>
        </div>
      ))}
    </section>
  ),
  faqs: ({ block: b }) => <Faqs eyebrow={b.eyebrow} heading={b.heading} groups={b.data} />,
  jobs: ({ block: b }) => (
    <section className="section site-width">
      {b.data.length ? (
        <>
          <SectionHead eyebrow={b.eyebrow} heading={b.heading} />
          <ul className="job-list">
            {b.data.map((job) => (
              <li key={job.slug}>
                <Link to="/careers/$slug" params={{ slug: job.slug }}>
                  <span>
                    <strong>{job.title}</strong>
                    {job.summary}
                  </span>
                  <span className="job-facts">
                    {job.department}
                    <br />
                    {job.location}, {job.kind.toLowerCase()}
                    {job.closes && (
                      <>
                        <br />
                        Apply by {longDate(job.closes)}
                      </>
                    )}
                  </span>
                  <ArrowUpRight size={22} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="empty-news">
          <h2>{b.empty_heading}</h2>
          <p>{b.empty_text}</p>
          <TextLink label="Meet our team" link="/about/team" />
        </div>
      )}
    </section>
  ),
  articles: ({ block: b }) => (
    <section className="section site-width">
      {b.data.length ? (
        <>
          <SectionHead eyebrow={b.eyebrow} heading={b.heading} />
          <ArticleCards articles={b.data} />
        </>
      ) : (
        (b.empty_heading || b.empty_text) && (
          <div className="empty-news">
            <span className="eyebrow">{b.eyebrow}</span>
            <h2 className="mt-5">{b.empty_heading}</h2>
            <p>{b.empty_text}</p>
            <TextLink label="Explore the investment guide" link="/investing-with-us" />
          </div>
        )
      )}
    </section>
  ),
  documents: ({ block: b }) => (
    <section className="section site-width">
      <SectionHead heading={b.heading} />
      {b.data.length ? (
        [...new Set(b.data.map((d) => d.category))].map((category) => (
          <div className="downloads" key={category}>
            <h3>{category}</h3>
            <ul>
              {b.data
                .filter((d) => d.category === category)
                .map((d) => (
                  <li key={d.url}>
                    <a href={d.url} target="_blank" rel="noreferrer">
                      <Download size={20} />
                      <span>
                        <strong>{d.title}</strong>
                        {d.description}
                      </span>
                      <small>
                        {d.type}, {fileSize(d.size)}
                      </small>
                    </a>
                  </li>
                ))}
            </ul>
          </div>
        ))
      ) : (
        <div className="empty-news">
          <p>{b.empty_text}</p>
          <TextLink label="Ask our team" link="/contact" />
        </div>
      )}
    </section>
  ),
  enquiry_form: ({ block: b }) => (
    <EnquiryForm heading={b.heading} text={b.text} topics={b.topics} />
  ),
  calculator: () => <Calculator />,
};

export function Blocks({ blocks }: { blocks: Block[] }) {
  return blocks.map((block) => {
    // Each view accepts exactly the block type it is listed under.
    const View = views[block.type] as ComponentType<{ block: Block }> | undefined;
    return (
      View && (
        <div key={block.id} data-block={block.id}>
          <View block={block} />
        </div>
      )
    );
  });
}
