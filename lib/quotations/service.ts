import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { vatOf } from "@/lib/domain/money";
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
  const customerId = (await prisma.customer.upsert({ where: { name: customerName }, create: { name: customerName }, update: {} })).id;
  const data = { ...q, customerId, ownerId: isManagement(viewer) ? ownerId : viewer.id };
  if (id) {
    await loadOwned(viewer, id);
    return prisma.quotation.update({ where: { id }, data });
  }
  return prisma.quotation.create({ data });
}

export async function deleteQuote(viewer: Viewer, id: string) {
  await loadOwned(viewer, id);
  await prisma.quotation.delete({ where: { id } });
}

/** WON creates a Job from the quotation (once); LOST/OPEN just change status. */
export async function setQuoteStatus(viewer: Viewer, id: string, status: "OPEN" | "WON" | "LOST"): Promise<{ jobId: string | null }> {
  const q = await loadOwned(viewer, id);
  if (status !== "WON" || q.jobId) {
    await prisma.quotation.update({ where: { id }, data: { status } });
    return { jobId: q.jobId };
  }
  const today = new Date();
  const job = await prisma.$transaction(async (tx) => {
    const j = await tx.job.create({
      data: {
        companyId: q.companyId,
        customerId: q.customerId,
        ownerId: q.ownerId,
        title: q.title,
        value: q.value,
        vat: vatOf(Number(q.value)),
        poDate: new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())),
        status: "NEW",
        statusNote: `จากใบเสนอราคา ${q.quoteNumber}`.trim(),
      },
    });
    await tx.quotation.update({ where: { id }, data: { status: "WON", probability: 100, jobId: j.id } });
    return j;
  });
  return { jobId: job.id };
}
