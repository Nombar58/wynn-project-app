import "server-only";
import { z } from "zod";
import { customerIdFor } from "@/lib/customers/service";
import { prisma } from "@/lib/db";
import { vatOf } from "@/lib/domain/money";
import { startOfTodayUtc } from "@/lib/notifications";
import { AccessDenied, assertCanAccess, isManagement, type Viewer } from "@/lib/scope-core";
import { money, optDate, optId } from "@/lib/validation/common";

export const QuoteSchema = z.object({
  companyId: z.string().min(1, "เลือกบริษัท"),
  customerName: z.string().trim().min(1, "กรอกชื่อลูกค้า").max(190),
  ownerId: optId,
  quoteNumber: z.string().trim().max(190).default(""),
  title: z.string().trim().min(1, "กรอกชื่องาน").max(190),
  value: money,
  quoteDate: optDate,
  expectedClose: optDate,
  probability: z.coerce.number().int().min(0, "0–100").max(100, "0–100"),
  note: z.string().max(1000).default(""),
});
export type QuoteInput = z.input<typeof QuoteSchema>;

async function loadOwned(viewer: Viewer, id: string) {
  const q = await prisma.quotation.findUnique({ where: { id } });
  if (!q) throw new AccessDenied();
  assertCanAccess(viewer, q.ownerId);
  return q;
}

export async function saveQuote(viewer: Viewer, input: QuoteInput, id?: string) {
  const { customerName, ownerId, ...q } = QuoteSchema.parse(input);
  if (id) await loadOwned(viewer, id);
  const customerId = await customerIdFor(viewer, customerName);
  const data = { ...q, customerId, ownerId: isManagement(viewer) ? ownerId : viewer.id };
  if (id) return prisma.quotation.update({ where: { id }, data });
  return prisma.quotation.create({ data });
}

export async function setExpectedClose(viewer: Viewer, id: string, date: string) {
  await loadOwned(viewer, id);
  const expectedClose = optDate.parse(date);
  if (!expectedClose) throw new z.ZodError([{ code: "custom", path: ["expectedClose"], message: "เลือกวันที่", input: date }]);
  await prisma.quotation.update({ where: { id }, data: { expectedClose } });
}

export async function deleteQuote(viewer: Viewer, id: string) {
  await loadOwned(viewer, id);
  await prisma.quotation.delete({ where: { id } });
}

export class QuoteHasJob extends Error {
  constructor() {
    super("ใบเสนอราคานี้สร้างงานไปแล้ว ให้ยกเลิกหรือลบงานนั้นก่อน ไม่เช่นนั้นยอดจะถูกนับซ้ำ");
  }
}

/** WON creates a Job from the quotation (once). Leaving WON needs that job cancelled or deleted, or the amount would count twice. */
export async function setQuoteStatus(viewer: Viewer, id: string, status: "OPEN" | "WON" | "LOST"): Promise<{ jobId: string | null; created: boolean }> {
  const q = await loadOwned(viewer, id);
  const linked = q.jobId ? await prisma.job.findUnique({ where: { id: q.jobId }, select: { status: true } }) : null;
  const live = !!linked && linked.status !== "CANCELLED";
  if (status !== "WON") {
    if (live) throw new QuoteHasJob();
    // a won quote sits at 100%; back in follow-up it needs a fresh estimate
    await prisma.quotation.update({ where: { id }, data: { status, jobId: null, ...(status === "OPEN" && q.status === "WON" ? { probability: 50 } : {}) } });
    return { jobId: null, created: false };
  }
  if (live) {
    await prisma.quotation.update({ where: { id }, data: { status } });
    return { jobId: q.jobId, created: false };
  }
  const job = await prisma.$transaction(async (tx) => {
    const j = await tx.job.create({
      data: {
        companyId: q.companyId,
        customerId: q.customerId,
        ownerId: q.ownerId,
        title: q.title,
        value: q.value,
        vat: vatOf(Number(q.value)),
        poDate: startOfTodayUtc(),
        status: "NEW",
        statusNote: `จากใบเสนอราคา ${q.quoteNumber}`.trim(),
      },
    });
    await tx.quotation.update({ where: { id }, data: { status: "WON", probability: 100, jobId: j.id } });
    return j;
  });
  return { jobId: job.id, created: true };
}
