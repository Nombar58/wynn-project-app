import "server-only";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { AccessDenied, assertManagement, isManagement, type Viewer } from "@/lib/scope-core";

const opt = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `ยาวเกิน ${max} ตัวอักษร`)
    .nullish()
    .transform((v) => v || null);

export const CustomerSchema = z.object({
  name: z.string().trim().min(1, "กรอกชื่อลูกค้า").max(190),
  taxId: opt(20),
  industry: opt(100),
  contactName: opt(190),
  phone: opt(50),
  email: opt(190).refine((v) => v == null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "อีเมลไม่ถูกต้อง"),
  address: opt(1000),
  note: opt(1000),
});

export class DuplicateCustomer extends Error {
  constructor() {
    super("มีลูกค้าชื่อนี้อยู่แล้ว");
  }
}

/** Management sees every customer; a Sale Eng. only those they have a job or quotation with. */
export async function canSeeCustomer(viewer: Viewer, customerId: string): Promise<boolean> {
  if (isManagement(viewer)) return true;
  const [j, q] = await Promise.all([
    prisma.job.count({ where: { customerId, ownerId: viewer.id } }),
    prisma.quotation.count({ where: { customerId, ownerId: viewer.id } }),
  ]);
  return j + q > 0;
}

export async function saveCustomer(viewer: Viewer, input: z.input<typeof CustomerSchema>, id?: string) {
  const data = CustomerSchema.parse(input);
  try {
    if (!id) return await prisma.customer.create({ data });
    if (!(await prisma.customer.findUnique({ where: { id } })) || !(await canSeeCustomer(viewer, id))) throw new AccessDenied();
    return await prisma.customer.update({ where: { id }, data });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new DuplicateCustomer();
    throw e;
  }
}

export async function deleteCustomer(viewer: Viewer, id: string) {
  assertManagement(viewer);
  const c = await prisma.customer.findUnique({ where: { id }, include: { _count: { select: { jobs: true, quotations: true, issues: true } } } });
  if (!c) throw new AccessDenied();
  if (c._count.jobs + c._count.quotations + c._count.issues > 0) throw new Error("ลูกค้ารายนี้มีงาน ใบเสนอราคา หรือปัญหาผูกอยู่ ลบไม่ได้");
  await prisma.customer.delete({ where: { id } });
}
