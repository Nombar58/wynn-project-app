export type AchievementStatus = "ตามแผน" | "ต้องเร่งรัด" | "ต่ำกว่าเป้า";

export function marginOf(value: number, cost: number | null | undefined) {
  if (cost == null) return { margin: null, marginPct: null } as const;
  const margin = value - cost;
  return { margin, marginPct: value > 0 ? margin / value : null };
}

export type TypeSummary = { type: "PRODUCT" | "SERVICE" | null; jobs: number; sales: number; share: number; marginPct: number | null; costedJobs: number };

/** Sales and margin per job type. Margin covers only jobs with a known cost; the unclassified row appears only when needed. */
export function summarizeByType(jobs: { type: "PRODUCT" | "SERVICE" | null; value: number; cost: number | null }[]): TypeSummary[] {
  const total = jobs.reduce((a, j) => a + j.value, 0);
  return (["PRODUCT", "SERVICE", null] as const)
    .map((type) => {
      const js = jobs.filter((j) => j.type === type);
      const costed = js.filter((j) => j.cost != null);
      const sales = js.reduce((a, j) => a + j.value, 0);
      const costedSales = costed.reduce((a, j) => a + j.value, 0);
      return {
        type,
        jobs: js.length,
        sales,
        share: total > 0 ? sales / total : 0,
        marginPct: costedSales > 0 ? (costedSales - costed.reduce((a, j) => a + (j.cost ?? 0), 0)) / costedSales : null,
        costedJobs: costed.length,
      };
    })
    .filter((r) => r.type !== null || r.jobs > 0);
}

export type ProductSummary = { id: string | null; name: string; isOther: boolean; jobs: number; sales: number; share: number };

/** Sales per product group over product jobs only. Jobs without a group collect under id null. */
export function summarizeProducts(jobs: { type: string | null; value: number; group: { id: string; name: string; isOther: boolean } | null }[]): ProductSummary[] {
  const products = jobs.filter((j) => j.type === "PRODUCT");
  const total = products.reduce((a, j) => a + j.value, 0);
  const rows = new Map<string | null, ProductSummary>();
  for (const j of products) {
    const g = j.group ?? { id: null, name: "ยังไม่ระบุกลุ่ม", isOther: true };
    const r = rows.get(g.id) ?? { ...g, jobs: 0, sales: 0, share: 0 };
    r.jobs += 1;
    r.sales += j.value;
    rows.set(g.id, r);
  }
  return [...rows.values()].map((r) => ({ ...r, share: total > 0 ? r.sales / total : 0 }));
}

/** Best sellers first; "อื่นๆ" and ungrouped jobs go last without a rank. */
export function rankProducts(rows: ProductSummary[], by: "sales" | "jobs"): (ProductSummary & { rank: number | null })[] {
  const other = by === "sales" ? "jobs" : "sales";
  const sorted = [...rows].sort((a, b) => Number(a.isOther) - Number(b.isOther) || b[by] - a[by] || b[other] - a[other]);
  return sorted.map((r, i) => ({ ...r, rank: r.isOther ? null : i + 1 }));
}

/** Target × elapsed fraction of `year` as of `asOf` (clamped to 0..target). */
export function prorated(target: number, asOf: Date, year: number): number {
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  const t = asOf.getTime();
  if (t < start) return 0;
  if (t >= end) return target;
  // count the current day as elapsed
  const elapsed = Math.min(end, t + 86_400_000) - start;
  return (target * elapsed) / (end - start);
}

export function achievementStatus(actual: number, proratedTarget: number): AchievementStatus {
  if (proratedTarget <= 0) return "ตามแผน";
  const r = actual / proratedTarget;
  if (r >= 1) return "ตามแผน";
  if (r >= 0.5) return "ต้องเร่งรัด";
  return "ต่ำกว่าเป้า";
}

export function monthKey(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function cashflowByMonth(
  inst: { amount: number; dueDate: Date | null; paidDate: Date | null }[],
): { month: string; expected: number; received: number }[] {
  const m = new Map<string, { month: string; expected: number; received: number }>();
  const get = (k: string) => {
    let r = m.get(k);
    if (!r) m.set(k, (r = { month: k, expected: 0, received: 0 }));
    return r;
  };
  for (const i of inst) {
    if (i.dueDate) get(monthKey(i.dueDate)).expected += i.amount;
    if (i.paidDate) get(monthKey(i.paidDate)).received += i.amount;
  }
  return [...m.values()].sort((a, b) => a.month.localeCompare(b.month));
}

/** Received and still owed on a job (gross = incl. VAT). A PAID job without installments was settled in full. */
export function settlement(status: string, gross: number, installments: { amount: number; status: string }[]) {
  const sum = (paid: boolean) => installments.filter((i) => (i.status === "PAID") === paid).reduce((a, i) => a + i.amount, 0);
  const received = sum(true);
  if (status === "CANCELLED") return { received, outstanding: 0 };
  if (status === "PAID") return installments.length ? { received, outstanding: sum(false) } : { received: gross, outstanding: 0 };
  return { received, outstanding: Math.max(0, gross - received) };
}

/** Open quotes per forecast month. One past its expected close counts in the current month until its date is updated. */
export function pipelineByMonth<T extends { value: number; probability: number; expectedClose: Date | null; status: string }>(quotes: T[], today: Date): Map<string, (T & { weighted: number; late: boolean })[]> {
  const out = new Map<string, (T & { weighted: number; late: boolean })[]>();
  for (const q of quotes) {
    if (q.status !== "OPEN" || !q.expectedClose) continue;
    const late = q.expectedClose < today;
    const k = monthKey(late ? today : q.expectedClose);
    out.set(k, [...(out.get(k) ?? []), { ...q, late, weighted: (q.value * q.probability) / 100 }]);
  }
  for (const list of out.values()) list.sort((a, b) => b.weighted - a.weighted);
  return out;
}
