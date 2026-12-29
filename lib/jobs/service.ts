import "server-only";
import { z } from "zod";
import { customerIdFor } from "@/lib/customers/service";
import { prisma } from "@/lib/db";
import { vatOf } from "@/lib/domain/money";
import { startOfTodayUtc } from "@/lib/notifications";
import { AccessDenied, assertCanAccess, assertManagement, isManagement, ownerWhere, resolveSubject, type Viewer } from "@/lib/scope-core";
import { money, optDate, optId, optMoney } from "@/lib/validation/common";

export const JobSchema = z
  .object({
    companyId: z.string().min(1, "เลือกบริษัท"),
    customerName: z.string().trim().min(1, "กรอกชื่อลูกค้า").max(190),
    ownerId: optId,
    poNumber: z.string().trim().max(190).default(""),
    title: z.string().trim().min(1, "กรอกชื่องาน").max(190),
    type: z.enum(["PRODUCT", "SERVICE", ""]).nullish().transform((v) => v || null),
    // the field is absent from the form for services, so a missing key must be fine
    productGroupId: z.string().nullish().transform((v) => v || null),
    poDate: optDate,
    value: money,
    vatExempt: z.union([z.boolean(), z.literal("on"), z.literal("")]).transform((v) => v === true || v === "on").default(false),
    cost: optMoney,
    status: z.enum(["NEW", "IN_PROGRESS", "DELIVERED", "BILLED", "PAID", "CANCELLED"]),
    progress: z.coerce.number().int().min(0, "0–100").max(100, "0–100"),
    startDate: optDate,
    dueDate: optDate,
    statusNote: z.string().max(1000).default(""),
    urgent: z.union([z.boolean(), z.literal("on"), z.literal("")]).transform((v) => v === true || v === "on").default(false),
  })
  .refine((j) => !j.startDate || !j.dueDate || j.dueDate >= j.startDate, { path: ["dueDate"], message: "วันกำหนดส่งต้องไม่ก่อนวันเริ่ม" });
export type JobInput = z.input<typeof JobSchema>;

export const ProgressSchema = z.object({
  status: JobSchema.shape.status,
  progress: JobSchema.shape.progress,
  statusNote: JobSchema.shape.statusNote,
  dueDate: optDate,
});

export const MilestoneSchema = z.object({
  name: z.string().trim().min(1, "กรอกชื่อ").max(190),
  plannedDate: optDate,
  actualDate: optDate,
  done: z.union([z.boolean(), z.literal("on"), z.literal("")]).transform((v) => v === true || v === "on").default(false),
});
export const InstallmentSchema = z.object({
  label: z.string().trim().min(1, "กรอกชื่องวด").max(190),
  amount: money,
  invoiceDate: optDate,
  dueDate: optDate,
  paidDate: optDate,
  status: z.enum(["PLANNED", "INVOICED", "PAID"]),
});

async function loadOwned(viewer: Viewer, jobId: string) {
  const job = await prisma.job.findUnique({ where: { id: jobId }, select: { id: true, ownerId: true } });
  if (!job) throw new AccessDenied();
  assertCanAccess(viewer, job.ownerId);
  return job;
}

function toData(viewer: Viewer, j: z.output<typeof JobSchema>) {
  const { ownerId, ...rest } = j;
  delete (rest as Partial<typeof rest>).customerName;
  return {
    ...rest,
    vat: j.vatExempt ? 0 : vatOf(j.value),
    productGroupId: j.type === "PRODUCT" ? j.productGroupId : null,
    ownerId: isManagement(viewer) ? ownerId : viewer.id,
    completedDate: j.status === "PAID" || j.status === "DELIVERED" || j.status === "BILLED" ? (j.dueDate ?? null) : null,
  };
}

export async function createJob(viewer: Viewer, input: JobInput) {
  const j = JobSchema.parse(input);
  return prisma.job.create({ data: { ...toData(viewer, j), customerId: await customerIdFor(viewer, j.customerName) } });
}

export async function updateJob(viewer: Viewer, id: string, input: JobInput) {
  await loadOwned(viewer, id);
  const j = JobSchema.parse(input);
  const data = toData(viewer, j);
  return prisma.job.update({ where: { id }, data: { ...data, completedDate: undefined, customerId: await customerIdFor(viewer, j.customerName) } });
}

/** The quick update from the job page: only status, %, note and due date; everything else stays as it is. */
export async function updateProgress(viewer: Viewer, id: string, input: z.input<typeof ProgressSchema>) {
  await loadOwned(viewer, id);
  const p = ProgressSchema.parse(input);
  const { startDate } = await prisma.job.findUniqueOrThrow({ where: { id }, select: { startDate: true } });
  if (startDate && p.dueDate && p.dueDate < startDate) {
    throw new z.ZodError([{ code: "custom", path: ["dueDate"], message: "วันกำหนดส่งต้องไม่ก่อนวันเริ่ม", input: p.dueDate }]);
  }
  return prisma.job.update({ where: { id }, data: p });
}

export async function deleteJob(viewer: Viewer, id: string) {
  await loadOwned(viewer, id);
  await prisma.job.delete({ where: { id } });
}

export async function assignOwner(viewer: Viewer, jobId: string, ownerId: string | null) {
  assertManagement(viewer);
  await prisma.job.update({ where: { id: jobId }, data: { ownerId } });
}

export async function getJobForViewer(viewer: Viewer, id: string) {
  const job = await prisma.job.findUnique({
    where: { id },
    include: {
      company: true,
      customer: true,
      productGroup: { select: { name: true } },
      owner: { select: { id: true, name: true, initials: true } },
      milestones: { orderBy: [{ sort: "asc" }, { plannedDate: "asc" }] },
      installments: { orderBy: [{ dueDate: "asc" }] },
      quotation: { select: { id: true, quoteNumber: true } },
    },
  });
  if (!job) return null;
  if (resolveSubject(viewer) && job.ownerId !== viewer.id) return null;
  return job;
}

export async function saveMilestone(viewer: Viewer, jobId: string, input: z.input<typeof MilestoneSchema>, id?: string) {
  await loadOwned(viewer, jobId);
  const m = MilestoneSchema.parse(input);
  if (id) {
    const r = await prisma.milestone.updateMany({ where: { id, jobId }, data: m });
    if (!r.count) throw new AccessDenied();
    return;
  }
  const sort = await prisma.milestone.count({ where: { jobId } });
  await prisma.milestone.create({ data: { ...m, jobId, sort } });
}

export async function deleteMilestone(viewer: Viewer, jobId: string, id: string) {
  await loadOwned(viewer, jobId);
  await prisma.milestone.deleteMany({ where: { id, jobId } });
}

export async function saveInstallment(viewer: Viewer, jobId: string, input: z.input<typeof InstallmentSchema>, id?: string) {
  await loadOwned(viewer, jobId);
  const i = InstallmentSchema.parse(input);
  const data = { ...i, paidDate: i.status === "PAID" ? (i.paidDate ?? startOfTodayUtc()) : null };
  if (id) {
    const r = await prisma.billingInstallment.updateMany({ where: { id, jobId }, data });
    if (!r.count) throw new AccessDenied();
    return;
  }
  await prisma.billingInstallment.create({ data: { ...data, jobId } });
}

export async function deleteInstallment(viewer: Viewer, jobId: string, id: string) {
  await loadOwned(viewer, jobId);
  await prisma.billingInstallment.deleteMany({ where: { id, jobId } });
}

export { ownerWhere };
