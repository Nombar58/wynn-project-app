import { describe, expect, it } from "vitest";
import { evaluateRules, type RuleInput } from "@/lib/domain/notify-rules";

const today = new Date("2026-12-17T00:00:00Z");
const d = (s: string) => new Date(`${s}T00:00:00Z`);
const base: RuleInput = { today, jobs: [], installments: [], quotes: [], issues: [], companies: [] };
const job = (o: Partial<RuleInput["jobs"][number]>) => ({ id: "j1", ownerId: "u1", title: "Pallet", dueDate: null, status: "IN_PROGRESS", ...o });
const types = (i: Partial<RuleInput>) => evaluateRules({ ...base, ...i }).map((x) => x.type);

describe("notification rules", () => {
  it("JOB_OVERDUE only for open jobs past due", () => {
    expect(types({ jobs: [job({ dueDate: d("2026-12-15") })] })).toContain("JOB_OVERDUE");
    expect(types({ jobs: [job({ dueDate: d("2026-12-15"), status: "PAID" })] })).toEqual([]);
    const [o] = evaluateRules({ ...base, jobs: [job({ dueDate: d("2026-12-15") })] });
    expect(o.alsoManagement).toBe(true);
    expect(o.dayKey).toBe("2026-12-15");
  });
  it("JOB_DUE_SOON within 7 days inclusive", () => {
    expect(types({ jobs: [job({ dueDate: d("2026-12-17") })] })).toEqual(["JOB_DUE_SOON"]);
    expect(types({ jobs: [job({ dueDate: d("2026-12-24") })] })).toEqual(["JOB_DUE_SOON"]);
    expect(types({ jobs: [job({ dueDate: d("2026-12-25") })] })).toEqual([]);
  });
  it("billing rules", () => {
    const inst = (o: object) => ({ id: "i1", jobId: "j1", ownerId: "u1", label: "Down 50%", jobTitle: "Pallet", dueDate: d("2026-12-20"), status: "INVOICED", ...o });
    expect(types({ installments: [inst({})] })).toEqual(["BILLING_DUE_SOON"]);
    expect(types({ installments: [inst({ dueDate: d("2026-12-01") })] })).toEqual(["PAYMENT_OVERDUE"]);
    expect(types({ installments: [inst({ dueDate: d("2026-12-01"), status: "PAID" })] })).toEqual([]);
  });
  it("QUOTE_PAST_CLOSE for open quotes only", () => {
    const q = (o: object) => ({ id: "q1", ownerId: "u1", title: "Pallet RS00", expectedClose: d("2026-12-01"), status: "OPEN", ...o });
    expect(types({ quotes: [q({})] })).toEqual(["QUOTE_PAST_CLOSE"]);
    expect(types({ quotes: [q({ status: "WON" })] })).toEqual([]);
  });
  it("ISSUE_DUE within 3 days or overdue, unresolved", () => {
    const i = (o: object) => ({ id: "s1", ownerId: "u1", topic: "Modify Lift", dueDate: d("2026-12-20"), resolved: false, ...o });
    expect(types({ issues: [i({})] })).toEqual(["ISSUE_DUE"]);
    expect(types({ issues: [i({ dueDate: d("2026-12-21") })] })).toEqual([]);
    expect(types({ issues: [i({ dueDate: d("2026-11-01"), resolved: true })] })).toEqual([]);
  });
  it("BELOW_TARGET goes to management only", () => {
    const out = evaluateRules({
      ...base,
      companies: [
        { id: "c1", name: "SCC", actual: 1_704_560, target: 10_000_000 },
        { id: "c2", name: "Wynn", actual: 33_277_240, target: 30_000_000 },
      ],
    });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ type: "BELOW_TARGET", ownerId: null, alsoManagement: true, entityId: "c1", dayKey: "2026-12" });
  });
});
