import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Calculator as CalculatorIcon } from "lucide-react";
import { useState } from "react";
import { calculateProjection, projectionModes, projectionSchema } from "../lib/projection";
import { currency } from "../lib/site";
import { useSite } from "./site-shell";

export function Calculator() {
  const { funds } = useSite();
  const [fund, setFund] = useState("");
  const [mode, setMode] = useState("");
  const [months, setMonths] = useState("");
  const [initial, setInitial] = useState("");
  const [monthly, setMonthly] = useState("");
  const [rate, setRate] = useState("");
  const [deposits, setDeposits] = useState<string[]>([]);
  const [result, setResult] = useState<ReturnType<typeof calculateProjection> | null>(null);
  const count = Math.min(60, Math.max(0, Math.floor(Number(months) || 0)));
  const varying = Array.from({ length: count }, (_, i) => deposits[i] ?? "");
  const needsInitial = mode === "lumpsum" || mode === "hybrid";
  const needsMonthly = mode === "monthly" || mode === "hybrid";
  const candidate = {
    fund,
    mode,
    months: Number(months),
    annualRate: Number(rate),
    initial: needsInitial ? Number(initial) : 0,
    monthly: needsMonthly ? Number(monthly) : 0,
    deposits: mode === "varying" ? varying.map(Number) : [],
  };
  const validation = projectionSchema.safeParse(candidate);
  const complete =
    !!fund &&
    !!mode &&
    !!months &&
    !!rate &&
    (!needsInitial || initial !== "") &&
    (!needsMonthly || monthly !== "") &&
    (mode !== "varying" || varying.every((v) => v !== ""));
  const ready = complete && validation.success;
  const change = () => setResult(null);
  return (
    <section className="section site-width calculator-layout">
      <form
        className="calculator-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) setResult(calculateProjection(candidate));
        }}
      >
        <label>
          Fund *
          <select
            required
            value={fund}
            onChange={(e) => {
              setFund(e.target.value);
              change();
            }}
          >
            <option value="">Select fund...</option>
            {funds.map((f) => (
              <option key={f.slug} value={f.slug}>
                Longhorn {f.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Projection Mode *
          <select
            required
            value={mode}
            onChange={(e) => {
              setMode(e.target.value);
              change();
            }}
          >
            <option value="">Select mode...</option>
            {Object.entries(projectionModes).map(([key, title]) => (
              <option key={key} value={key}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Investment Period (months) *
          <input
            required
            type="number"
            min="1"
            max="60"
            step="1"
            placeholder="1–60"
            value={months}
            onChange={(e) => {
              setMonths(e.target.value);
              change();
            }}
          />
          <small>Maximum 60 months</small>
        </label>
        {needsInitial && (
          <label>
            Lumpsum deposit (ZMW) *
            <input
              required
              type="number"
              min="0"
              max="100000000"
              step="0.01"
              value={initial}
              onChange={(e) => {
                setInitial(e.target.value);
                change();
              }}
            />
          </label>
        )}
        {needsMonthly && (
          <label>
            Monthly deposit (ZMW) *
            <input
              required
              type="number"
              min="0"
              max="100000000"
              step="0.01"
              value={monthly}
              onChange={(e) => {
                setMonthly(e.target.value);
                change();
              }}
            />
          </label>
        )}
        {mode === "varying" && count > 0 && (
          <fieldset className="varying-deposits">
            <legend>Monthly deposits (ZMW)</legend>
            {varying.map((value, i) => (
              <label key={i}>
                Month {i + 1} deposit (ZMW) *
                <input
                  required
                  type="number"
                  min="0"
                  max="100000000"
                  step="0.01"
                  value={value}
                  onChange={(e) => {
                    setDeposits((prev) => {
                      const next = [...prev];
                      next[i] = e.target.value;
                      return next;
                    });
                    change();
                  }}
                />
              </label>
            ))}
          </fieldset>
        )}
        <label>
          Assumed annual return (%) *
          <input
            required
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={rate}
            onChange={(e) => {
              setRate(e.target.value);
              change();
            }}
          />
        </label>
        <p className="risk-note text-muted-foreground">
          Official fund rates are not connected. Enter your own assumption for an illustrative
          scenario—not the selected fund’s actual performance. Monthly compounding; deposits at
          month end; lumpsum at the start. Excludes fees, taxes and inflation.
        </p>
        {complete && !validation.success && (
          <p role="alert">
            Please use a whole investment period from 1–60 months, deposits from K0–K100,000,000 and
            a return from 0–100%.
          </p>
        )}
        <button type="submit" className="button" disabled={!ready}>
          Calculate Projection <CalculatorIcon size={17} />
        </button>
        {fund && (
          <Link to="/funds/$slug" params={{ slug: fund }}>
            View selected fund details <ArrowUpRight size={15} />
          </Link>
        )}
      </form>
      <div className={`calculator-result${result ? "" : " projection-empty"}`} aria-live="polite">
        {result ? (
          <>
            <span className="eyebrow">ILLUSTRATIVE VALUE AFTER {result.months} MONTHS</span>
            <p>Longhorn {funds.find((f) => f.slug === result.fund)?.name}</p>
            <strong data-testid="projected-value">{currency(result.balance)}</strong>
            <div className="result-row">
              <span>Your total contributions</span>
              <b>{currency(result.contributions)}</b>
            </div>
            <div className="result-row">
              <span>Illustrative investment growth</span>
              <b>{currency(result.growth)}</b>
            </div>
            <div className="result-chart" aria-hidden="true">
              {result.balances.map((balance, i) => (
                <span
                  key={i}
                  style={{
                    height: `${Math.max(2, (balance / Math.max(1, ...result.balances)) * 100)}%`,
                  }}
                />
              ))}
            </div>
            <p>
              This is a scenario, not a forecast or an offer. Actual returns vary, and your
              investment may lose value.
            </p>
            <Link to="/contact" className="button light">
              Make a plan with our team <ArrowUpRight size={17} />
            </Link>
          </>
        ) : (
          <>
            <CalculatorIcon size={36} />
            <h2>No Projection Yet</h2>
            <p>Select a fund, projection mode, and enter your details to see estimated returns.</p>
          </>
        )}
      </div>
    </section>
  );
}
