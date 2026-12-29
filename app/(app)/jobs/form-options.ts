import "server-only";
import { prisma } from "@/lib/db";

export async function jobFormOptions() {
  const [companies, customers, engineers, productGroups] = await Promise.all([
    prisma.company.findMany({ orderBy: { code: "asc" }, select: { id: true, name: true } }),
    prisma.customer.findMany({ orderBy: { name: "asc" }, select: { name: true } }),
    prisma.user.findMany({ where: { role: "SALE_ENGINEER", active: true }, orderBy: { initials: "asc" }, select: { id: true, initials: true, name: true } }),
    prisma.productGroup.findMany({ orderBy: [{ isOther: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
  ]);
  return { companies, customers: customers.map((c) => c.name), engineers, productGroups };
}
