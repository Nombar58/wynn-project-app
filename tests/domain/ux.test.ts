import { describe, expect, it } from "vitest";
import { ceDates } from "@/lib/domain/notify-labels";
import { groupByDay } from "@/lib/domain/notify-group";
import { evaluateRules } from "@/lib/domain/notify-rules";
import { pipelineByMonth } from "@/lib/domain/metrics";
import { nextSort, parseSort } from "@/lib/domain/sort";
import { timelineRange } from "@/lib/domain/timeline";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const today = d("2026-12-29");

describe("sorting", () => {
  const cols = { due: "asc", value: "desc" } as const;
  const fb = { col: "value", dir: "desc" } as const;
  it("reads the parameter and ignores anything unknown", () => {
    expect(parseSort("due.desc", cols, fb)).toEqual({ col: "due", dir: "desc" });
    expect(parseSort("due", cols, fb)).toEqual({ col: "due", dir: "asc" });
    expect(parseSort("", cols, fb)).toEqual(fb);
    expect(parseSort("toString.asc", cols, fb)).toEqual(fb);
  });
  it("flips the active column and starts others in their own direction", () => {
    expect(nextSort({ col: "due", dir: "asc" }, "due", cols)).toBe("due.desc");
    expect(nextSort({ col: "due", dir: "asc" }, "value", cols)).toBe("value.desc");
  });
});

describe("timelineRange", () => {
  it("keeps today in view whatever the dates", () => {
    expect(timelineRange([], today)).toEqual({ from: d("2026-10-01"), to: d("2027-04-01") });
    expect(timelineRange([{ start: d("2026-09-10"), due: d("2027-05-20") }], today)).toEqual({ from: d("2026-09-01"), to: d("2027-06-01") });
    expect(timelineRange([{ start: d("2019-01-01"), due: d("2031-01-01") }], today)).toEqual({ from: d("2026-06-01"), to: d("2027-09-01") });
  });
});

describe("notifications text", () => {
  it("writes C.E. years, also in old rows", () => {
    const [n] = evaluateRules({ today, jobs: [{ id: "j", ownerId: null, title: "Pallet", dueDate: d("2026-12-07"), status: "NEW" }], installments: [], quotes: [], issues: [], companies: [] });
    expect(n.message).toBe("Pallet — กำหนดส่ง 7 ธ.ค. 2026");
    expect(ceDates("Pallet — กำหนดส่ง 7 ธ.ค. 69")).toBe(n.message);
    expect(ceDates(n.message)).toBe(n.message);
  });
  it("groups by the Bangkok day", () => {
    const at = (s: string) => ({ createdAt: new Date(s) });
    const g = groupByDay([at("2026-12-28T18:00:00Z"), at("2026-12-28T16:00:00Z"), at("2026-12-20T03:00:00Z")], today);
    expect(g.map((x) => x.label)).toEqual(["วันนี้", "เมื่อวาน", "20 ธ.ค. 2026"]);
  });
});

describe("pipelineByMonth", () => {
  it("counts late quotes in the current month and leaves out closed or undated ones", () => {
    const q = (o: object) => ({ value: 1000, probability: 50, expectedClose: d("2027-01-15"), status: "OPEN", ...o });
    const m = pipelineByMonth([q({}), q({ expectedClose: d("2026-11-01"), probability: 10 }), q({ status: "WON" }), q({ expectedClose: null })], today);
    expect([...m.keys()].sort()).toEqual(["2026-12", "2027-01"]);
    expect(m.get("2026-12")![0]).toMatchObject({ late: true, weighted: 100 });
    expect(m.get("2027-01")![0]).toMatchObject({ late: false, weighted: 500 });
  });
});
