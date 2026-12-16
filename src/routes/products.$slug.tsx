import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Checks, FundCards } from "../components/blocks";
import { PageIntro } from "../components/cms-page";
import { getService } from "../lib/cms.functions";
import { pageHead } from "../lib/site";

export const Route = createFileRoute("/products/$slug")({
  loader: ({ params }) => getService({ data: params.slug }),
  head: ({ loaderData: s }) => (s ? pageHead(s.title, s.paragraphs[0] ?? s.subtitle, s.image) : {}),
  component: Product,
});

function Product() {
  const s = Route.useLoaderData();
  return (
    <>
      <PageIntro eyebrow="OUR SOLUTIONS" title={s.title} description={s.subtitle} />
      <section className="section site-width reading-grid">
        <div className="prose">
          <h2>{s.heading}</h2>
          {s.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
          <Checks items={s.points} />
          <Link to="/contact" className="button">
            Discuss your goals <ArrowUpRight size={17} />
          </Link>
        </div>
        <aside>
          {s.image && (
            <img
              className="service-image"
              src={s.image.url}
              alt={s.image.alt}
              width="466"
              height="336"
              loading="lazy"
            />
          )}
          <div className="info-panel">
            <h3>Let’s find your next step.</h3>
            <p>
              Speak with our team about your goals, investment horizon and the solution that fits
              your needs.
            </p>
            <Link to="/portal" className="text-link">
              Start your journey <ArrowUpRight size={17} />
            </Link>
          </div>
        </aside>
      </section>
      {s.funds.length > 0 && (
        <section className="section site-width">
          <div className="section-heading">
            <h2>Discover our {s.funds.length} funds.</h2>
          </div>
          <FundCards funds={s.funds} />
        </section>
      )}
    </>
  );
}
