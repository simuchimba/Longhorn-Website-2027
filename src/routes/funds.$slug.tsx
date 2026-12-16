import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Download } from "lucide-react";
import { PageIntro } from "../components/cms-page";
import { getFund } from "../lib/cms.functions";
import { pageHead } from "../lib/site";

export const Route = createFileRoute("/funds/$slug")({
  loader: ({ params }) => getFund({ data: params.slug }),
  head: ({ loaderData: f }) => (f ? pageHead(f.name, f.summary) : {}),
  component: Fund,
});

function Fund() {
  const f = Route.useLoaderData();
  const percent = (value: string | null) => value && `${value}%`;
  const terms = [
    ["Minimum investment", f.minimum_amount && `K${Number(f.minimum_amount).toLocaleString("en")}`],
    ["Minimum investment period", f.minimum_period],
    ["Risk profile", f.risk_profile],
    ["Annual management fee", percent(f.management_fee)],
    ["Initial fee", percent(f.initial_fee)],
    ["Withdrawal fee", percent(f.withdrawal_fee)],
    ["Early withdrawal fee", percent(f.early_withdrawal_fee)],
    ["Valuation", f.valuation],
    ["Income distribution", f.income],
  ].filter(([, value]) => value);
  return (
    <>
      <PageIntro eyebrow="UNIT TRUST FUNDS" title={f.name} description={f.summary} />
      <section className="section site-width reading-grid">
        <div className="prose">
          <h2>A fund for your next chapter.</h2>
          {f.paragraphs.length ? (
            f.paragraphs.map((p) => <p key={p}>{p}</p>)
          ) : (
            <p>
              Each fund has its own investment mandate, risk profile and holding period. Our team
              can help you understand the terms before you invest.
            </p>
          )}
          {terms.length ? (
            <dl className="fact-table">
              {terms.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>
              Please contact our team for the current fund fact sheet, minimum investment, fees and
              redemption terms.
            </p>
          )}
          <p>Confirm current terms with Longhorn before investing. Returns are not guaranteed.</p>
          <Link to="/contact" className="button">
            Talk to a fund specialist <ArrowUpRight size={17} />
          </Link>
        </div>
        <aside className="info-panel">
          <h3>Invest with a clear picture.</h3>
          <p>
            Fund manager: Longhorn Associates
            <br />
            Trustee: AMG Global
            <br />
            Custodian: Stanbic Nominees
            <br />
            Regulator: Securities and Exchange Commission
          </p>
          <div className="panel-links">
            {f.fact_sheet && (
              <a href={f.fact_sheet} target="_blank" rel="noreferrer" className="text-link">
                Download the fact sheet <Download size={17} />
              </a>
            )}
            <Link to="/compare-funds" className="text-link">
              Compare with other funds <ArrowUpRight size={17} />
            </Link>
            <Link to="/estimate-your-earnings" className="text-link">
              Explore an investment scenario <ArrowUpRight size={17} />
            </Link>
          </div>
        </aside>
      </section>
    </>
  );
}
