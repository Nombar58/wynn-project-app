import { describe, expect, it } from "vitest";
import { formatThb, parseThb } from "@/lib/domain/money";
import {
  achievementStatus,
  cashflowByMonth,
  marginOf,
  prorated,
  rankProducts,
  settlement,
  summarizeByType,
  summarizeProducts,
  weightedPipeline,
} from "@/lib/domain/metrics";

describe("money", () => {
  it("parses sheet number formats", () => {
    expect(parseThb("  1,684,200.00 ")).toBe(1684200);
    expect(parseThb("-3,277,240.00")).toBe(-3277240);
    expect(parseThb("  -   ")).toBeNull();
    expect(parseThb("")).toBeNull();
  });
  it("formats THB", () => {
    expect(formatThb(1684200)).toBe("฿1,684,200");
    expect(formatThb(1684200, { compact: true })).toBe("฿1.68M");
  });
});

describe("margin", () => {
  it("never yields NaN", () => {
    expect(marginOf(0, 0)).toEqual({ margin: 0, marginPct: null });
    expect(marginOf(1000, null)).toEqual({ margin: null, marginPct: null });
    expect(marginOf(1000, 750).marginPct).toBeCloseTo(0.25);
  });
});

describe("achievement", () => {
  it("labels like the sheet", () => {
    expect(achievementStatus(110.92, 100)).toBe("ตามแผน");
    expect(achievementStatus(57.45, 100)).toBe("ต้องเร่งรัด");
    expect(achievementStatus(17.05, 100)).toBe("ต่ำกว่าเป้า");
  });
  it("prorates by elapsed year", () => {
    expect(prorated(365, new Date(Date.UTC(2026, 0, 1)), 2026)).toBeCloseTo(1, 0);
    expect(prorated(100, new Date(Date.UTC(2027, 5, 1)), 2026)).toBe(100);
    expect(prorated(100, new Date(Date.UTC(2025, 5, 1)), 2026)).toBe(0);
  });
});

describe("pipeline & cash", () => {
  it("weights only OPEN quotes by close month", () => {
    const m = weightedPipeline([
      { value: 5_400_000, probability: 40, expectedClose: new Date("2026-12-31"), status: "OPEN" },
      { value: 1, probability: 100, expectedClose: new Date("2026-12-01"), status: "WON" },
    ]);
    expect(m.get("2026-12")).toBe(2_160_000);
  });
  it("buckets expected vs received", () => {
    const r = cashflowByMonth([
      { amount: 100, dueDate: new Date("2026-12-10"), paidDate: null },
      { amount: 50, dueDate: new Date("2026-11-10"), paidDate: new Date("2026-12-02") },
    ]);
    expect(r).toEqual([
      { month: "2026-11", expected: 50, received: 0 },
      { month: "2026-12", expected: 100, received: 50 },
    ]);
  });
});

describe("summarizeByType", () => {
  it("splits sales and uses only costed jobs for margin", () => {
    const r = summarizeByType([
      { type: "PRODUCT", value: 300, cost: 240 },
      { type: "PRODUCT", value: 500, cost: null },
      { type: "SERVICE", value: 200, cost: null },
    ]);
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ type: "PRODUCT", jobs: 2, sales: 800, share: 0.8, marginPct: 0.2, costedJobs: 1 });
    expect(r[1]).toMatchObject({ type: "SERVICE", sales: 200, marginPct: null });
  });
  it("adds an unclassified row only when there are such jobs", () => {
    expect(summarizeByType([{ type: null, value: 10, cost: null }]).map((x) => x.type)).toEqual(["PRODUCT", "SERVICE", null]);
    expect(summarizeByType([])[0].share).toBe(0);
  });
});

describe("product ranking", () => {
  const g = (id: string, isOther = false) => ({ id, name: id, isOther });
  const rows = summarizeProducts([
    { type: "PRODUCT", value: 500, group: g("tallow") },
    { type: "PRODUCT", value: 50, group: g("crumbs") },
    { type: "PRODUCT", value: 50, group: g("crumbs") },
    { type: "PRODUCT", value: 390, group: g("other", true) },
    { type: "PRODUCT", value: 10, group: null },
    { type: "SERVICE", value: 9999, group: null },
  ]);
  it("counts product jobs only", () => {
    expect(rows.reduce((a, r) => a + r.sales, 0)).toBe(1000);
    expect(rows.find((r) => r.id === "tallow")?.share).toBe(0.5);
  });
  it("ranks by sales or PO count and leaves the rest unranked at the end", () => {
    expect(rankProducts(rows, "sales").map((r) => [r.id, r.rank])).toEqual([["tallow", 1], ["crumbs", 2], ["other", null], [null, null]]);
    expect(rankProducts(rows, "jobs")[0]).toMatchObject({ id: "crumbs", rank: 1, jobs: 2 });
  });
});

describe("settlement", () => {
  it.each([
    ["open job: the rest is outstanding", "IN_PROGRESS", [{ amount: 40, status: "PAID" }], { received: 40, outstanding: 67 }],
    ["paid job without installments is settled in full", "PAID", [], { received: 107, outstanding: 0 }],
    ["paid job with installments follows them", "PAID", [{ amount: 100, status: "PAID" }, { amount: 7, status: "INVOICED" }], { received: 100, outstanding: 7 }],
    ["cancelled job owes nothing", "CANCELLED", [{ amount: 40, status: "PAID" }, { amount: 67, status: "PLANNED" }], { received: 40, outstanding: 0 }],
  ])("%s", (_, status, inst, want) => {
    expect(settlement(status, 107, inst)).toEqual(want);
  });
});
