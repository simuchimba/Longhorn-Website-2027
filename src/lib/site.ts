import type { Picture } from "./cms";

export function pageHead(title: string, description: string, image?: Picture | null) {
  return {
    meta: [
      { title: `${title} | Longhorn Associates` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} | Longhorn Associates` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      ...(image
        ? [
            { property: "og:image", content: image.url },
            { name: "twitter:image", content: image.url },
          ]
        : []),
    ],
  };
}
export function projectInvestment(
  initial: number,
  monthly: number,
  years: number,
  annualRate: number,
) {
  const months = Math.round(Math.max(0, Math.min(50, years)) * 12);
  const rate = Math.max(0, Math.min(100, annualRate)) / 1200;
  let balance = Math.max(0, initial);
  for (let i = 0; i < months; i++) balance = balance * (1 + rate) + Math.max(0, monthly);
  const contributions = Math.max(0, initial) + Math.max(0, monthly) * months;
  return { balance, contributions, growth: balance - contributions };
}
export const currency = (value: number) =>
  `K${value.toLocaleString("en-ZM", { maximumFractionDigits: 0 })}`;
