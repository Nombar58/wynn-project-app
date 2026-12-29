import type { JobStatus, JobType, QuoteStatus } from "@prisma/client";
import type { Tone } from "@/components/shell/ui";

const dateFmt = new Intl.DateTimeFormat("th-TH-u-ca-gregory", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const monthFmt = new Intl.DateTimeFormat("th-TH-u-ca-gregory", { month: "short", year: "2-digit", timeZone: "UTC" });

export function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return dateFmt.format(typeof d === "string" ? new Date(d) : d);
}

/** "2026-12" → "ธ.ค. 26" */
export function fmtMonth(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return monthFmt.format(new Date(Date.UTC(y, m - 1, 1)));
}

/** Today in Thailand (UTC+7) as yyyy-mm-dd, on server and client alike. */
export function todayInput(): string {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}

/** yyyy-mm-dd for <input type=date> */
export function toInputDate(d: Date | null | undefined): string {
  return d ? d.toISOString().slice(0, 10) : "";
}

export const JOB_STATUS: Record<JobStatus, { label: string; tone: Tone }> = {
  NEW: { label: "ใหม่", tone: "info" },
  IN_PROGRESS: { label: "กำลังดำเนินการ", tone: "warn" },
  DELIVERED: { label: "ส่งมอบแล้ว", tone: "info" },
  BILLED: { label: "วางบิลแล้ว", tone: "good" },
  PAID: { label: "รับเงินแล้ว", tone: "good" },
  CANCELLED: { label: "ยกเลิก", tone: "neutral" },
};
export const JOB_TYPE: Record<JobType, string> = { PRODUCT: "สินค้า", SERVICE: "บริการ" };
export const JOB_TYPE_NONE = "ยังไม่ระบุ";
export const OPEN_JOB_STATUSES: JobStatus[] = ["NEW", "IN_PROGRESS"];

export const QUOTE_STATUS: Record<QuoteStatus, { label: string; tone: Tone }> = {
  OPEN: { label: "กำลังติดตาม", tone: "info" },
  WON: { label: "ได้งาน", tone: "good" },
  LOST: { label: "ไม่ได้งาน", tone: "neutral" },
};

export const INSTALLMENT_STATUS = {
  PLANNED: { label: "วางแผน", tone: "neutral" as Tone },
  INVOICED: { label: "วางบิลแล้ว", tone: "warn" as Tone },
  PAID: { label: "รับเงินแล้ว", tone: "good" as Tone },
};

export const ACHIEVEMENT_TONE: Record<string, Tone> = { ตามแผน: "good", ต้องเร่งรัด: "warn", ต่ำกว่าเป้า: "bad" };
