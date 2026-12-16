import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { ArticleCards, longDate } from "../components/blocks";
import { Html } from "../components/smart-link";
import { getArticle } from "../lib/cms.functions";
import { pageHead } from "../lib/site";

export const Route = createFileRoute("/insights/$slug")({
  loader: ({ params }) => getArticle({ data: params.slug }),
  head: ({ loaderData: a }) => (a ? pageHead(a.title, a.excerpt, a.cover) : {}),
  component: Article,
});

function Article() {
  const a = Route.useLoaderData();
  return (
    <>
      <article className="article site-width">
        <Link to="/insights" className="text-link">
          <ArrowLeft size={16} /> All insights
        </Link>
        <h1>{a.title}</h1>
        <p className="article-intro">{a.excerpt}</p>
        <p className="article-meta">
          {a.author && `By ${a.author}. `}
          <time dateTime={a.date}>{longDate(a.date)}</time>. {a.minutes} minute read.
        </p>
        {a.cover && (
          <img
            src={a.cover.url}
            alt={a.cover.alt}
            width={a.cover.width ?? undefined}
            height={a.cover.height ?? undefined}
          />
        )}
        <Html html={a.body} className="prose rich-text" />
      </article>
      {a.more.length > 0 && (
        <section className="section site-width">
          <div className="section-heading">
            <h2>More insights</h2>
          </div>
          <ArticleCards articles={a.more} />
        </section>
      )}
    </>
  );
}
