import type { Metadata } from "next";
import Link from "next/link";
import { TargetsForm } from "@/components/settings/settings-forms";
import { requireManagement } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { num } from "@/lib/domain/money";
import { startOfTodayUtc } from "@/lib/notifications";
import { sp, type SearchParams } from "@/lib/page-scope";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "เป้าหมายยอดขาย" };

export default async function TargetsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireManagement();
  const now = startOfTodayUtc().getUTCFullYear();
  const raw = Number(sp((await searchParams).year));
  const year = Number.isInteger(raw) && raw >= 2000 && raw <= 2100 ? raw : now;
  const [companies, sales, targetYears] = await Promise.all([
    prisma.company.findMany({ orderBy: { code: "asc" }, include: { targets: { where: { year, month: null } } } }),
    prisma.job.groupBy({ by: ["companyId"], where: { status: { not: "CANCELLED" }, poDate: { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) } }, _sum: { value: true } }),
    prisma.target.findMany({ distinct: ["year"], select: { year: true } }),
  ]);
  const years = [...new Set([now - 1, now, now + 1, year, ...targetYears.map((t) => t.year)])].sort((a, b) => a - b);
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-1">
        {years.map((y) => (
          <Link key={y} href={`/settings/targets?year=${y}`} className={cn("inline-flex min-h-11 items-center rounded-md px-3 text-sm sm:min-h-8", y === year ? "bg-primary text-primary-foreground" : "hover:bg-accent")}>
            {y}
          </Link>
        ))}
        <form action="/settings/targets" className="ml-auto flex items-center gap-2">
          <label htmlFor="add-year" className="text-sm text-muted-foreground">เพิ่ม/ไปปี</label>
          <input id="add-year" name="year" type="number" min={2000} max={2100} required placeholder={String(now + 2)} className="h-11 w-24 sm:h-9 rounded-md border bg-background px-2 text-sm tabular-nums" />
          <button type="submit" className="h-11 rounded-md border px-3 sm:h-9 text-sm hover:bg-accent">ไป</button>
        </form>
      </div>
      <TargetsForm
        key={year}
        year={year}
        companies={companies.map((c) => ({ id: c.id, name: c.name, amount: c.targets[0] ? num(c.targets[0].amount) : null, actual: num(sales.find((s) => s.companyId === c.id)?._sum.value) }))}
      />
    </>
  );
}
