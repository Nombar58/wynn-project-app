import type { Metadata } from "next";
import Link from "next/link";
import { TargetsForm } from "@/components/settings/settings-forms";
import { prisma } from "@/lib/db";
import { num } from "@/lib/domain/money";
import { sp, type SearchParams } from "@/lib/page-scope";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "เป้าหมายยอดขาย" };

export default async function TargetsPage({ searchParams }: { searchParams: SearchParams }) {
  const now = new Date().getUTCFullYear();
  const year = Number(sp((await searchParams).year)) || now;
  const [companies, sales] = await Promise.all([
    prisma.company.findMany({ orderBy: { code: "asc" }, include: { targets: { where: { year, month: null } } } }),
    prisma.job.groupBy({ by: ["companyId"], where: { status: { not: "CANCELLED" }, poDate: { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) } }, _sum: { value: true } }),
  ]);
  return (
    <>
      <div className="mb-3 flex items-center gap-1">
        {[now - 1, now, now + 1].map((y) => (
          <Link key={y} href={`/settings/targets?year=${y}`} className={cn("rounded-md px-3 py-1.5 text-sm", y === year ? "bg-primary text-primary-foreground" : "hover:bg-accent")}>
            {y}
          </Link>
        ))}
      </div>
      <TargetsForm
        key={year}
        year={year}
        companies={companies.map((c) => ({ id: c.id, name: c.name, amount: c.targets[0] ? num(c.targets[0].amount) : null, actual: num(sales.find((s) => s.companyId === c.id)?._sum.value) }))}
      />
    </>
  );
}
