import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { AccessDenied, assertCanAccess, isManagement, type Viewer } from "@/lib/scope-core";
import { optDate, optId } from "@/lib/validation/common";

export const IssueSchema = z.object({
  companyId: optId,
  customerName: z.string().trim().max(190).default(""),
  ownerId: optId,
  topic: z.string().trim().min(1, "กรอกหัวข้อปัญหา").max(2000),
  problem: z.string().max(1000).default(""),
  solution: z.string().max(1000).default(""),
  dueDate: optDate,
  statusText: z.string().max(1000).default(""),
  resolved: z.union([z.boolean(), z.literal("on"), z.literal("")]).transform((v) => v === true || v === "on").default(false),
});

async function loadOwned(viewer: Viewer, id: string) {
  const i = await prisma.issue.findUnique({ where: { id } });
  if (!i) throw new AccessDenied();
  assertCanAccess(viewer, i.ownerId);
  return i;
}

export async function saveIssue(viewer: Viewer, input: z.input<typeof IssueSchema>, id?: string) {
  const { customerName, ownerId, ...rest } = IssueSchema.parse(input);
  const customerId = customerName ? (await prisma.customer.upsert({ where: { name: customerName }, create: { name: customerName }, update: {} })).id : null;
  const data = { ...rest, customerId, ownerId: isManagement(viewer) ? ownerId : viewer.id };
  if (id) {
    await loadOwned(viewer, id);
    return prisma.issue.update({ where: { id }, data });
  }
  return prisma.issue.create({ data });
}

export async function deleteIssue(viewer: Viewer, id: string) {
  await loadOwned(viewer, id);
  await prisma.issue.delete({ where: { id } });
}

export async function toggleIssue(viewer: Viewer, id: string, resolved: boolean) {
  await loadOwned(viewer, id);
  await prisma.issue.update({ where: { id }, data: { resolved } });
}
