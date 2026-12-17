import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { AccessDenied, assertManagement, type Viewer } from "@/lib/scope-core";

export const DEFAULT_PASSWORD = "changeme123";

export const UserSchema = z.object({
  name: z.string().trim().min(1, "กรอกชื่อ").max(190),
  initials: z.string().trim().toUpperCase().min(1, "กรอกชื่อย่อ").max(10),
  email: z.string().trim().toLowerCase().email("อีเมลไม่ถูกต้อง"),
  role: z.enum(["MANAGEMENT", "SALE_ENGINEER"]),
  active: z.union([z.boolean(), z.literal("on"), z.literal("")]).transform((v) => v === true || v === "on").default(true),
});

export async function saveUser(viewer: Viewer, input: z.input<typeof UserSchema>, id?: string) {
  assertManagement(viewer);
  const u = UserSchema.parse(input);
  if (id === viewer.id && (u.role !== "MANAGEMENT" || !u.active)) throw new Error("ไม่สามารถลดสิทธิ์หรือปิดบัญชีของตัวเองได้");
  if (id) return prisma.user.update({ where: { id }, data: u });
  return prisma.user.create({ data: { ...u, passwordHash: await hashPassword(DEFAULT_PASSWORD), mustChangePassword: true } });
}

export async function resetPassword(viewer: Viewer, id: string) {
  assertManagement(viewer);
  await prisma.user.update({ where: { id }, data: { passwordHash: await hashPassword(DEFAULT_PASSWORD), mustChangePassword: true } });
}

export const TargetSchema = z.object({
  companyId: z.string().min(1),
  year: z.coerce.number().int().min(2000).max(2100),
  amount: z.coerce.number().finite().min(0),
});

export async function saveTarget(viewer: Viewer, input: z.input<typeof TargetSchema>) {
  assertManagement(viewer);
  const t = TargetSchema.parse(input);
  const existing = await prisma.target.findFirst({ where: { companyId: t.companyId, year: t.year, month: null } });
  if (existing) return prisma.target.update({ where: { id: existing.id }, data: { amount: t.amount } });
  return prisma.target.create({ data: { ...t, month: null } });
}

export async function changePassword(viewer: Viewer, current: string, next: string) {
  if (next.length < 8) throw new Error("รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร");
  const u = await prisma.user.findUnique({ where: { id: viewer.id } });
  if (!u || !(await verifyPassword(current, u.passwordHash))) throw new AccessDenied();
  await prisma.user.update({ where: { id: viewer.id }, data: { passwordHash: await hashPassword(next), mustChangePassword: false } });
}
