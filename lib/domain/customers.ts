import { marginOf } from "./metrics";

export type CustomerJob = {
  customerId: string;
  companyId: string;
  value: number;
  cost: number | null;
  poDate: Date | null;
  status: string;
};

export type CustomerStat = {
  customerId: string;
  jobs: number;
  openJobs: number;
  total: number;
  yearValue: number;
  prevYearValue: number;
  firstPo: Date | null;
  lastPo: Date | null;
  marginPct: number | null;
};

const OPEN = new Set(["NEW", "IN_PROGRESS"]);
const yearOf = (d: Date | null) => (d ? d.getUTCFullYear() : null);

/** Per-customer roll-up of non-cancelled jobs. `year` drives yearValue / prevYearValue. */
export function summarizeCustomers(jobs: CustomerJob[], year: number): Map<string, CustomerStat> {
  const out = new Map<string, CustomerStat & { _cv: number; _cc: number }>();
  for (const j of jobs) {
    if (j.status === "CANCELLED") continue;
    let s = out.get(j.customerId);
    if (!s) {
      s = { customerId: j.customerId, jobs: 0, openJobs: 0, total: 0, yearValue: 0, prevYearValue: 0, firstPo: null, lastPo: null, marginPct: null, _cv: 0, _cc: 0 };
      out.set(j.customerId, s);
    }
    s.jobs++;
    if (OPEN.has(j.status)) s.openJobs++;
    s.total += j.value;
    const y = yearOf(j.poDate);
    if (y === year) s.yearValue += j.value;
    if (y === year - 1) s.prevYearValue += j.value;
    if (j.poDate) {
      if (!s.firstPo || j.poDate < s.firstPo) s.firstPo = j.poDate;
      if (!s.lastPo || j.poDate > s.lastPo) s.lastPo = j.poDate;
    }
    if (j.cost != null) {
      s._cv += j.value;
      s._cc += j.cost;
    }
  }
  const result = new Map<string, CustomerStat>();
  for (const [k, { _cv, _cc, ...s }] of out) result.set(k, { ...s, marginPct: _cv > 0 ? marginOf(_cv, _cc).marginPct : null });
  return result;
}

/** Share of `year` sales held by the top `n` customers (0..1), null when there are no sales. */
export function topShare(stats: Iterable<CustomerStat>, n: number): number | null {
  const vals = [...stats].map((s) => s.yearValue).filter((v) => v > 0).sort((a, b) => b - a);
  const all = vals.reduce((a, v) => a + v, 0);
  if (all <= 0) return null;
  return vals.slice(0, n).reduce((a, v) => a + v, 0) / all;
}

/** A customer is "new" in `year` when its first PO falls in that year. */
export const isNewIn = (s: CustomerStat, year: number) => yearOf(s.firstPo) === year;
