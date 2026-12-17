import { describe, expect, it } from "vitest";
import { isNewIn, summarizeCustomers, topShare } from "@/lib/domain/customers";

const d = (y: number, m: number) => new Date(Date.UTC(y, m - 1, 1));
const jobs = [
  { customerId: "a", companyId: "w", value: 100, cost: 80, poDate: d(2026, 3), status: "PAID" },
  { customerId: "a", companyId: "w", value: 50, cost: null, poDate: d(2025, 6), status: "PAID" },
  { customerId: "a", companyId: "s", value: 10, cost: null, poDate: d(2026, 9), status: "IN_PROGRESS" },
  { customerId: "a", companyId: "s", value: 999, cost: null, poDate: d(2026, 9), status: "CANCELLED" },
  { customerId: "b", companyId: "w", value: 40, cost: 30, poDate: d(2026, 1), status: "NEW" },
];

describe("summarizeCustomers", () => {
  const m = summarizeCustomers(jobs, 2026);
  it("rolls up totals, year values and skips cancelled", () => {
    const a = m.get("a")!;
    expect(a).toMatchObject({ jobs: 3, openJobs: 1, total: 160, yearValue: 110, prevYearValue: 50 });
    expect(a.firstPo).toEqual(d(2025, 6));
    expect(a.lastPo).toEqual(d(2026, 9));
  });
  it("margin uses only jobs with a cost", () => {
    expect(m.get("a")!.marginPct).toBeCloseTo(0.2);
    expect(m.get("b")!.marginPct).toBeCloseTo(0.25);
  });
  it("new-customer and concentration helpers", () => {
    expect(isNewIn(m.get("a")!, 2026)).toBe(false);
    expect(isNewIn(m.get("b")!, 2026)).toBe(true);
    expect(topShare(m.values(), 1)).toBeCloseTo(110 / 150);
    expect(topShare([], 5)).toBeNull();
  });
});
