import { Link } from "@tanstack/react-router";
import { useState } from "react";
import type { Fund } from "../lib/cms";
import { BlockIcon } from "./block-icon";

const percent = (value: string | null) => (value === null ? null : `${value}%`);
const rows: [string, (fund: Fund) => string | null][] = [
  ["Risk profile", (f) => f.risk_profile],
  [
    "Minimum investment",
    (f) => (f.minimum_amount === null ? null : `K${Number(f.minimum_amount).toLocaleString("en")}`),
  ],
  ["Minimum period", (f) => f.minimum_period],
  ["Annual management fee", (f) => percent(f.management_fee)],
  ["Initial fee", (f) => percent(f.initial_fee)],
  ["Withdrawal fee", (f) => percent(f.withdrawal_fee)],
  ["Early withdrawal fee", (f) => percent(f.early_withdrawal_fee)],
  ["Income", (f) => f.income],
];
const MOST = 3;

export function FundCompare({
  heading,
  note,
  funds,
}: {
  heading: string;
  note: string;
  funds: Fund[];
}) {
  // Start with funds whose terms are published, so the table has something to show.
  const [chosen, setChosen] = useState(() =>
    [...funds]
      .sort((a, b) => Number(!!b.risk_profile) - Number(!!a.risk_profile))
      .slice(0, 2)
      .map((f) => f.slug),
  );
  const shown = funds.filter((f) => chosen.includes(f.slug));
  const toggle = (slug: string) =>
    setChosen((now) => (now.includes(slug) ? now.filter((s) => s !== slug) : [...now, slug]));
  return (
    <section className="section site-width compare">
      {heading && <h2>{heading}</h2>}
      <fieldset>
        <legend>
          Choose up to three funds <span role="status">{shown.length} of 3 chosen</span>
        </legend>
        {funds.map((fund) => {
          const on = chosen.includes(fund.slug);
          return (
            <label key={fund.slug}>
              <input
                type="checkbox"
                checked={on}
                disabled={!on && shown.length >= MOST}
                onChange={() => toggle(fund.slug)}
              />
              <BlockIcon name={fund.icon} size={18} />
              {fund.name}
            </label>
          );
        })}
      </fieldset>
      {shown.length > 0 ? (
        <div className="compare-scroll" tabIndex={0} role="region" aria-label="Fund comparison">
          <table>
            <thead>
              <tr>
                <td />
                {shown.map((fund) => (
                  <th key={fund.slug} scope="col">
                    {fund.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">What it does</th>
                {shown.map((fund) => (
                  <td key={fund.slug}>{fund.summary}</td>
                ))}
              </tr>
              {rows.map(([label, value]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  {shown.map((fund) => (
                    <td key={fund.slug}>
                      {value(fund) || <span className="ask">Ask our team</span>}
                    </td>
                  ))}
                </tr>
              ))}
              <tr>
                <th scope="row">Details</th>
                {shown.map((fund) => (
                  <td key={fund.slug}>
                    <Link to="/funds/$slug" params={{ slug: fund.slug }}>
                      View {fund.name}
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <p className="compare-empty">Choose a fund above to see its terms.</p>
      )}
      {note && <p className="notice">{note}</p>}
    </section>
  );
}
