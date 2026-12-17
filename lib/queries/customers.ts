import "server-only";
import { prisma } from "@/lib/db";
import { summarizeCustomers, type CustomerStat } from "@/lib/domain/customers";
import { num } from "@/lib/domain/money";
import { ownerWhere } from "@/lib/scope-core";

export type CustomerRow = {
  id: string;
  name: string;
  industry: string | null;
  contactName: string | null;
  phone: string | null;
  stat: CustomerStat | null;
  openQuotes: number;
  openQuoteValue: number;
};

/** Customers visible to `subject` (null = everyone) with their job roll-ups. */
export async function getCustomerRows(subject: string | null, year: number): Promise<CustomerRow[]> {
  const own = ownerWhere(subject);
  const [customers, jobs, quotes] = await Promise.all([
    prisma.customer.findMany({
      where: subject ? { OR: [{ jobs: { some: own } }, { quotations: { some: own } }] } : {},
      select: { id: true, name: true, industry: true, contactName: true, phone: true },
    }),
    prisma.job.findMany({ where: own, select: { customerId: true, companyId: true, value: true, cost: true, poDate: true, status: true } }),
    prisma.quotation.groupBy({ by: ["customerId"], where: { ...own, status: "OPEN" }, _sum: { value: true }, _count: true }),
  ]);
  const stats = summarizeCustomers(
    jobs.map((j) => ({ ...j, value: num(j.value), cost: j.cost == null ? null : num(j.cost) })),
    year,
  );
  const q = new Map(quotes.map((x) => [x.customerId, x]));
  return customers.map((c) => ({
    ...c,
    stat: stats.get(c.id) ?? null,
    openQuotes: q.get(c.id)?._count ?? 0,
    openQuoteValue: num(q.get(c.id)?._sum.value),
  }));
}

export async function jobYears(): Promise<number[]> {
  const rows = await prisma.$queryRaw<{ y: number | bigint }[]>`SELECT DISTINCT YEAR(poDate) AS y FROM Job WHERE poDate IS NOT NULL ORDER BY y DESC`;
  return rows.map((r) => Number(r.y));
}

export async function industryOptions(): Promise<string[]> {
  const rows = await prisma.customer.findMany({ where: { industry: { not: null } }, distinct: ["industry"], select: { industry: true }, orderBy: { industry: "asc" } });
  return rows.map((r) => r.industry!).filter(Boolean);
}
