import { describe, it, expect } from "vitest";
import { projectInvestment } from "../lib/site";
describe("Illustrative investment calculator", () => {
  it("adds end-of-month contributions without growth at zero return", () => {
    expect(projectInvestment(1000, 100, 1, 0)).toEqual({
      balance: 2200,
      contributions: 2200,
      growth: 0,
    });
  });
  it("compounds monthly and adds contributions after interest", () => {
    const result = projectInvestment(1000, 100, 1 / 12, 12);
    expect(result.balance).toBeCloseTo(1110);
    expect(result.contributions).toBe(1100);
  });
  it("does not treat negative amounts as contributions", () => {
    expect(projectInvestment(-100, -10, 1, 0).balance).toBe(0);
  });
});

import { calculateProjection, projectionSchema } from "../lib/projection";
const base = {
  fund: "education",
  months: 2,
  annualRate: 12,
  initial: 1000,
  monthly: 100,
  deposits: [],
};
describe("Original calculator deposit modes", () => {
  it("supports a lumpsum at the start", () => {
    expect(calculateProjection({ ...base, mode: "lumpsum" }).balance).toBeCloseTo(1020.1);
  });
  it("supports regular month-end deposits", () => {
    expect(calculateProjection({ ...base, mode: "monthly" }).balance).toBeCloseTo(201);
  });
  it("combines lumpsum and monthly deposits in hybrid mode", () => {
    expect(calculateProjection({ ...base, mode: "hybrid" }).balance).toBeCloseTo(1221.1);
  });
  it("supports a separate deposit for each month", () => {
    expect(
      calculateProjection({ ...base, mode: "varying", deposits: [100, 200] }).balance,
    ).toBeCloseTo(301);
  });
  it("requires a whole period of 1–60 months", () => {
    for (const months of [0, 61, 1.5])
      expect(projectionSchema.safeParse({ ...base, mode: "monthly", months }).success).toBe(false);
    expect(projectionSchema.safeParse({ ...base, mode: "monthly", months: 60 }).success).toBe(true);
  });
  it("rejects invalid funds, amounts, modes and incomplete deposit schedules", () => {
    for (const patch of [
      { fund: "" },
      { mode: "fake" },
      { annualRate: Infinity },
      { initial: -1 },
      { monthly: 100000001 },
      { mode: "varying", deposits: [100] },
    ])
      expect(projectionSchema.safeParse({ ...base, mode: "monthly", ...patch }).success).toBe(
        false,
      );
  });
});
