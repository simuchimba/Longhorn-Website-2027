import { z } from "zod";

export const projectionModes = {
  varying: "Varying Monthly Deposits",
  monthly: "Monthly Deposits",
  lumpsum: "Lumpsum Deposit",
  hybrid: "Hybrid Deposits",
} as const;
const amount = z.number().finite().min(0).max(100000000);
export const projectionSchema = z
  .object({
    fund: z.string().min(1).max(120),
    mode: z.enum(["varying", "monthly", "lumpsum", "hybrid"]),
    months: z.number().int().min(1).max(60),
    annualRate: z.number().finite().min(0).max(100),
    initial: amount,
    monthly: amount,
    deposits: z.array(amount).max(60),
  })
  .superRefine((data, ctx) => {
    if (data.mode === "varying" && data.deposits.length !== data.months)
      ctx.addIssue({
        code: "custom",
        message: "Enter a deposit for every month.",
        path: ["deposits"],
      });
  });

// The same schema guards the form and calculation boundary. No inputs leave the browser.
export function calculateProjection(input: unknown) {
  const data = projectionSchema.parse(input);
  let balance = data.mode === "lumpsum" || data.mode === "hybrid" ? data.initial : 0;
  let contributions = balance;
  const balances: number[] = [];
  for (let month = 0; month < data.months; month++) {
    const deposit =
      data.mode === "varying"
        ? (data.deposits[month] ?? 0)
        : data.mode === "lumpsum"
          ? 0
          : data.monthly;
    balance = balance * (1 + data.annualRate / 1200) + deposit;
    contributions += deposit;
    balances.push(balance);
  }
  return {
    balance,
    contributions,
    growth: balance - contributions,
    balances,
    fund: data.fund,
    months: data.months,
  };
}
