import { parse } from "csv-parse/sync";
import { parseThb } from "@/lib/domain/money";

export type CompanyCode = "WYNN" | "SMOR" | "SCC" | "MOTO";

export type LedgerRow = {
  company: CompanyCode;
  poNumber: string;
  poDate: Date | null;
  customer: string;
  description: string;
  value: number;
  vat: number;
  isNew: boolean;
};

export type OrderRow = {
  section: "carried" | "month";
  company: CompanyCode | null;
  poNumber: string;
  title: string;
  customer: string;
  value: number;
  poDate: Date | null;
  statusNote: string;
  dueDate: Date | null;
  owner: string | null;
  urgent: boolean;
};

export type QuoteRow = {
  company: CompanyCode | null;
  quoteNumber: string;
  title: string;
  customer: string;
  value: number;
  expectedClose: Date | null;
  probability: number;
  note: string;
  owner: string | null;
};

export type ProgressRow = {
  company: CompanyCode | null;
  title: string;
  customer: string;
  value: number;
  progress: number;
  statusNote: string;
  date: Date | null;
  owner: string | null;
};

export type IssueRow = {
  company: CompanyCode | null;
  topic: string;
  problem: string;
  solution: string;
  customer: string;
  owner: string | null;
  dueDate: Date | null;
  statusText: string;
};

const EN_MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};
const TH_MONTHS: Record<string, number> = {
  "ม.ค.": 0, "ก.พ.": 1, "มี.ค.": 2, "เม.ย.": 3, "พ.ค.": 4, "มิ.ย.": 5,
  "ก.ค.": 6, "ส.ค.": 7, "ก.ย.": 8, "ต.ค.": 9, "พ.ย.": 10, "ธ.ค.": 11,
};

function year4(y: number): number {
  if (y < 100) return 2000 + y;
  if (y > 2400) return y - 543; // Buddhist era
  return y;
}

function mk(y: number, m: number, d: number): Date | null {
  if (m < 0 || m > 11 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(year4(y), m, d));
  return dt.getUTCDate() === d ? dt : null;
}

/**
 * Sheet dates: `1/13/2026` (M/D/YYYY, ledger tabs), `26/11/26` (D/M/YY),
 * `18-Jun-26`, `28 ส.ค. 26`. `dayFirst` forces D/M for 4-digit-year slash dates.
 */
export function parseSheetDate(s: string | null | undefined, opts: { dayFirst?: boolean } = {}): Date | null {
  const t = (s ?? "").trim();
  if (!t) return null;
  let m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (m) {
    const a = +m[1], b = +m[2], y = +m[3];
    const dayFirst = opts.dayFirst || m[3].length === 2 || a > 12;
    return dayFirst ? mk(y, b - 1, a) : mk(y, a - 1, b);
  }
  m = t.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{2}|\d{4})$/);
  if (m) {
    const mo = EN_MONTHS[m[2].toLowerCase()];
    return mo == null ? null : mk(+m[3], mo, +m[1]);
  }
  m = t.match(/^(\d{1,2})\s+(\S+)\s+(\d{2}|\d{4})$/);
  if (m) {
    const mo = TH_MONTHS[m[2]];
    return mo == null ? null : mk(+m[3], mo, +m[1]);
  }
  return null;
}

const CUSTOMER_ALIASES: Record<string, string> = {
  "g-tec": "G-TEKT",
  "g-tekt": "G-TEKT",
  inaba: "Thai Inaba",
  "thai inaba": "Thai Inaba",
  eurofin: "Eurofins",
  eurofins: "Eurofins",
  trf: "TRF Feed Mill",
  "trf feed mill": "TRF Feed Mill",
  "thai honda": "Thai Honda",
};

export function normalizeCustomer(name: string): string {
  const t = name.trim().replace(/\s+/g, " ");
  return CUSTOMER_ALIASES[t.toLowerCase()] ?? t;
}

export function normalizeCompany(name: string): CompanyCode | null {
  const t = name.trim().toLowerCase();
  if (t.startsWith("wynn")) return "WYNN";
  if (t.startsWith("smor")) return "SMOR";
  if (t.startsWith("scc")) return "SCC";
  if (t.startsWith("moto")) return "MOTO";
  return null;
}

function rows(csv: string): string[][] {
  return parse(csv, { relax_column_count: true, skip_empty_lines: false }) as string[][];
}

const c = (r: string[], i: number) => (r[i] ?? "").trim();
const pct = (s: string) => {
  const n = parseFloat(s.replace("%", ""));
  return Number.isFinite(n) ? n : 0;
};
const owner = (s: string) => (s.trim() ? s.trim().toUpperCase() : null);

export function parseLedger(csv: string, company: CompanyCode): LedgerRow[] {
  const out: LedgerRow[] = [];
  for (const r of rows(csv)) {
    const value = parseThb(c(r, 5));
    const po = c(r, 2);
    const desc = c(r, 4);
    if (value == null || c(r, 1) === "Total" || (!po && !desc)) continue;
    out.push({
      company,
      poNumber: po,
      poDate: parseSheetDate(c(r, 1)),
      customer: normalizeCustomer(c(r, 3)),
      description: desc,
      value,
      vat: parseThb(c(r, 6)) ?? 0,
      isNew: /new po/i.test(c(r, 8)),
    });
  }
  return out;
}

type Section = "carried" | "month" | "quotes" | "progress" | "issues" | null;

function sectionOf(first: string, current: Section): Section {
  if (/^2\.1\s/.test(first)) return "carried";
  if (/^2\.2\s/.test(first)) return "month";
  if (/^3\.1\s/.test(first)) return "quotes";
  if (/^(3\.2|3\.)\s/.test(first) || /^2\.\s/.test(first)) return null;
  if (/^4\.\s/.test(first)) return "progress";
  if (/^5\.\s/.test(first)) return "issues";
  if (first.startsWith("ลงชื่อ")) return null;
  return current;
}

export function parseMeeting(csv: string) {
  const orders: OrderRow[] = [];
  const quotations: QuoteRow[] = [];
  const progress: ProgressRow[] = [];
  const issues: IssueRow[] = [];
  let sec: Section = null;

  for (const r of rows(csv)) {
    const first = c(r, 0);
    const next = sectionOf(first, sec);
    if (next !== sec || /^\d+\./.test(first)) {
      sec = next;
      continue;
    }
    if (!sec || first === "บริษัท") continue;

    if (sec === "carried" || sec === "month") {
      if (!first) continue;
      orders.push({
        section: sec,
        company: normalizeCompany(first),
        poNumber: c(r, 1),
        title: c(r, 2),
        customer: normalizeCustomer(c(r, 3)),
        value: parseThb(c(r, 4)) ?? 0,
        poDate: parseSheetDate(c(r, 5)),
        statusNote: c(r, 6),
        dueDate: parseSheetDate(c(r, 8)),
        owner: owner(c(r, 9)),
        urgent: /urgent/i.test(c(r, 10)),
      });
    } else if (sec === "quotes") {
      if (!first) continue;
      quotations.push({
        company: normalizeCompany(first),
        quoteNumber: c(r, 1),
        title: c(r, 2),
        customer: normalizeCustomer(c(r, 3)),
        value: parseThb(c(r, 4)) ?? 0,
        expectedClose: parseSheetDate(c(r, 5)),
        probability: pct(c(r, 6)),
        note: c(r, 7),
        owner: owner(c(r, 9)),
      });
    } else if (sec === "progress") {
      if (!first) continue;
      progress.push({
        company: normalizeCompany(first),
        title: c(r, 2),
        customer: normalizeCustomer(c(r, 3)),
        value: parseThb(c(r, 4)) ?? 0,
        progress: pct(c(r, 5)),
        statusNote: c(r, 6),
        date: parseSheetDate(c(r, 8)),
        owner: owner(c(r, 9)),
      });
    } else if (sec === "issues") {
      const topic = c(r, 1), problem = c(r, 3), solution = c(r, 4);
      if (!topic && !problem && !solution) continue;
      issues.push({
        company: normalizeCompany(first),
        topic,
        problem,
        solution,
        customer: c(r, 5) ? normalizeCustomer(c(r, 5)) : "",
        owner: owner(c(r, 6)),
        dueDate: parseSheetDate(c(r, 7), { dayFirst: true }),
        statusText: c(r, 9),
      });
    }
  }
  return { orders, quotations, progress, issues };
}
