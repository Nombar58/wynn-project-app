import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { AccessDenied, assertCanAccess, customerWhere, isManagement, type Viewer } from "@/lib/scope-core";
import { optDate, optId } from "@/lib/validation/common";

const time = z
  .string()
  .nullish()
  .transform((v) => v || null)
  .refine((v) => !v || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), "เวลาไม่ถูกต้อง");

export const ActivitySchema = z
  .object({
    ownerId: optId,
    title: z.string().trim().min(1, "กรอกหัวข้อ").max(190, "ยาวเกิน 190 ตัวอักษร"),
    type: z.enum(["VISIT", "MEETING", "CALL", "SITE", "DELIVERY", "OTHER"]).default("OTHER"),
    date: optDate.refine((v) => v !== null, "เลือกวันที่").transform((v) => v as Date),
    endDate: optDate.optional().transform((v) => v ?? null),
    startTime: time,
    endTime: time,
    jobId: optId,
    customerId: optId,
    note: z.string().max(1000, "ยาวเกิน 1,000 ตัวอักษร").default(""),
    done: z.union([z.boolean(), z.literal("on"), z.literal("")]).transform((v) => v === true || v === "on").default(false),
  })
  .superRefine((a, ctx) => {
    const bad = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (a.endDate && a.endDate < a.date) bad("endDate", "ต้องไม่ก่อนวันเริ่ม");
    if (a.endTime && !a.startTime) bad("startTime", "ใส่เวลาเริ่มด้วย");
    const oneDay = !a.endDate || a.endDate.getTime() === a.date.getTime();
    if (oneDay && a.startTime && a.endTime && a.endTime <= a.startTime) bad("endTime", "ต้องหลังเวลาเริ่ม");
  });

async function loadOwned(viewer: Viewer, id: string) {
  const a = await prisma.activity.findUnique({ where: { id } });
  if (!a) throw new AccessDenied();
  assertCanAccess(viewer, a.ownerId);
  return a;
}

export async function saveActivity(viewer: Viewer, input: z.input<typeof ActivitySchema>, id?: string) {
  const a = ActivitySchema.parse(input);
  const old = id ? await loadOwned(viewer, id) : null;
  const ownerId = isManagement(viewer) ? (a.ownerId ?? old?.ownerId ?? viewer.id) : viewer.id;
  if (ownerId !== viewer.id && ownerId !== old?.ownerId && !(await prisma.user.count({ where: { id: ownerId, active: true } }))) throw new AccessDenied();
  // A link made earlier may stay even if the job has since moved to someone else.
  if (a.jobId && a.jobId !== old?.jobId) assertCanAccess(viewer, (await prisma.job.findUnique({ where: { id: a.jobId }, select: { ownerId: true } }))?.ownerId);
  if (a.customerId && a.customerId !== old?.customerId) {
    const seen = await prisma.customer.count({ where: { AND: [{ id: a.customerId }, customerWhere(isManagement(viewer) ? null : viewer.id)] } });
    if (!seen) throw new AccessDenied();
  }
  const data = { ...a, ownerId, endDate: a.endDate && a.endDate > a.date ? a.endDate : null };
  return id ? prisma.activity.update({ where: { id }, data }) : prisma.activity.create({ data });
}

export async function toggleActivity(viewer: Viewer, id: string, done: boolean) {
  await loadOwned(viewer, id);
  await prisma.activity.update({ where: { id }, data: { done } });
}

export async function deleteActivity(viewer: Viewer, id: string) {
  await loadOwned(viewer, id);
  await prisma.activity.delete({ where: { id } });
}
