import { formatThb } from "./money";
import { monthKey, prorated } from "./metrics";
import type { NotificationType } from "./notify-labels";

export type RuleInput = {
  today: Date;
  jobs: { id: string; ownerId: string | null; title: string; dueDate: Date | null; status: string }[];
  installments: {
    id: string;
    jobId: string;
    ownerId: string | null;
    label: string;
    jobTitle: string;
    dueDate: Date | null;
    status: string;
  }[];
  quotes: { id: string; ownerId: string | null; title: string; expectedClose: Date | null; status: string }[];
  issues: { id: string; ownerId: string | null; topic: string; dueDate: Date | null; resolved: boolean }[];
  companies: { id: string; name: string; actual: number; target: number }[];
};

export type Draft = {
  type: NotificationType;
  ownerId: string | null;
  alsoManagement: boolean;
  entityId: string;
  /** dedupe key: the due date (so a moved date re-notifies) or the month for target alerts */
  dayKey: string;
  title: string;
  message: string;
  link: string;
};

const CLOSED_JOB = new Set(["DELIVERED", "BILLED", "PAID", "CANCELLED"]);
const DAY = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const utcDay = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
const daysUntil = (due: Date, today: Date) => Math.round((utcDay(due) - utcDay(today)) / DAY);
const th = (d: Date) => d.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" });

export function evaluateRules(input: RuleInput): Draft[] {
  const { today } = input;
  const out: Draft[] = [];

  for (const j of input.jobs) {
    if (!j.dueDate || CLOSED_JOB.has(j.status)) continue;
    const n = daysUntil(j.dueDate, today);
    const base = { ownerId: j.ownerId, entityId: j.id, dayKey: iso(j.dueDate), link: `/jobs/${j.id}` };
    if (n < 0) {
      out.push({ ...base, type: "JOB_OVERDUE", alsoManagement: true, title: `งานล่าช้า ${-n} วัน`, message: `${j.title} — กำหนดส่ง ${th(j.dueDate)}` });
    } else if (n <= 7) {
      out.push({ ...base, type: "JOB_DUE_SOON", alsoManagement: false, title: n === 0 ? "ถึงกำหนดส่งวันนี้" : `ใกล้ถึงกำหนดส่ง (อีก ${n} วัน)`, message: `${j.title} — กำหนดส่ง ${th(j.dueDate)}` });
    }
  }

  for (const i of input.installments) {
    if (!i.dueDate || i.status === "PAID") continue;
    const n = daysUntil(i.dueDate, today);
    const base = { ownerId: i.ownerId, entityId: i.id, dayKey: iso(i.dueDate), link: `/jobs/${i.jobId}?tab=billing` };
    if (n < 0) {
      out.push({ ...base, type: "PAYMENT_OVERDUE", alsoManagement: true, title: `รับเงินล่าช้า ${-n} วัน`, message: `${i.jobTitle} · ${i.label} — ครบกำหนด ${th(i.dueDate)}` });
    } else if (n <= 7) {
      out.push({ ...base, type: "BILLING_DUE_SOON", alsoManagement: false, title: `ใกล้ครบกำหนดรับเงิน (อีก ${n} วัน)`, message: `${i.jobTitle} · ${i.label} — ${th(i.dueDate)}` });
    }
  }

  for (const q of input.quotes) {
    if (q.status !== "OPEN" || !q.expectedClose) continue;
    if (daysUntil(q.expectedClose, today) < 0) {
      out.push({ type: "QUOTE_PAST_CLOSE", ownerId: q.ownerId, alsoManagement: false, entityId: q.id, dayKey: iso(q.expectedClose), link: `/quotations?open=${q.id}`, title: "ใบเสนอราคาเลยวันคาดปิด", message: `${q.title} — คาดปิด ${th(q.expectedClose)}` });
    }
  }

  for (const s of input.issues) {
    if (s.resolved || !s.dueDate) continue;
    const n = daysUntil(s.dueDate, today);
    if (n <= 3) {
      out.push({ type: "ISSUE_DUE", ownerId: s.ownerId, alsoManagement: false, entityId: s.id, dayKey: iso(s.dueDate), link: "/issues", title: n < 0 ? `Action Plan เลยกำหนด ${-n} วัน` : "Action Plan ใกล้ถึงกำหนด", message: `${s.topic.slice(0, 120)} — ${th(s.dueDate)}` });
    }
  }

  for (const c of input.companies) {
    const p = prorated(c.target, today, today.getUTCFullYear());
    if (p > 0 && c.actual < 0.5 * p) {
      out.push({ type: "BELOW_TARGET", ownerId: null, alsoManagement: true, entityId: c.id, dayKey: monthKey(today), link: "/", title: `${c.name} ต่ำกว่าเป้า`, message: `ทำได้ ${formatThb(c.actual, { compact: true })} จากเป้าตามสัดส่วน ${formatThb(p, { compact: true })} (${Math.round((c.actual / p) * 100)}%)` });
    }
  }
  return out;
}
