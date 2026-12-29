import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { FilterBar } from "@/components/shell/filter-bar";
import { Dot, EmptyState, PageHeader } from "@/components/shell/ui";
import { ViewAsSelect } from "@/components/shell/view-as-select";
import { prisma } from "@/lib/db";
import { formatThb, num } from "@/lib/domain/money";
import { fmtDate, fmtMonth } from "@/lib/format";
import { startOfTodayUtc } from "@/lib/notifications";
import { pageScope, sp, type SearchParams } from "@/lib/page-scope";
import { ownerWhere } from "@/lib/scope-core";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Timeline" };
const DAY = 86_400_000;

export default async function TimelinePage({ searchParams }: { searchParams: SearchParams }) {
  const { subject, mgmt, engineers, params } = await pageScope(searchParams);
  const today = startOfTodayUtc();
  const scope = sp(params.scope) || "open";
  const company = sp(params.company);
  const q = sp(params.q);

  const where: Prisma.JobWhereInput = { ...ownerWhere(subject), dueDate: { not: null } };
  where.status = scope === "all" ? { not: "CANCELLED" } : { in: ["NEW", "IN_PROGRESS", "DELIVERED"] };
  if (company) where.company = { code: company };
  if (q) where.OR = [{ title: { contains: q } }, { customer: { name: { contains: q } } }, { poNumber: { contains: q } }];

  const [jobs, companies] = await Promise.all([
    prisma.job.findMany({ where, include: { customer: true, company: true, owner: { select: { initials: true } } }, orderBy: { dueDate: "asc" } }),
    prisma.company.findMany({ orderBy: { code: "asc" } }),
  ]);

  // window: 2 months back → 4 months ahead (widened to fit data, capped at 12 months)
  let from = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 2, 1));
  let to = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 4, 1));
  for (const j of jobs) {
    const s = j.startDate ?? j.poDate ?? j.dueDate!;
    if (s < from) from = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), 1));
    if (j.dueDate! >= to) to = new Date(Date.UTC(j.dueDate!.getUTCFullYear(), j.dueDate!.getUTCMonth() + 1, 1));
  }
  const maxSpan = 365 * DAY;
  if (to.getTime() - from.getTime() > maxSpan) from = new Date(Math.max(from.getTime(), to.getTime() - maxSpan));
  const total = to.getTime() - from.getTime();
  const pct = (d: Date) => Math.max(0, Math.min(100, ((d.getTime() - from.getTime()) / total) * 100));
  const months: { key: string; left: number }[] = [];
  for (let d = new Date(from); d < to; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    months.push({ key: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`, left: pct(d) });
  }
  const todayLeft = pct(today);

  const groups = new Map<string, typeof jobs>();
  for (const j of jobs) {
    const k = j.owner?.initials ?? "ยังไม่ระบุผู้รับผิดชอบ";
    groups.set(k, [...(groups.get(k) ?? []), j]);
  }

  return (
    <>
      <PageHeader title="Timeline" description="ระยะเวลางานตั้งแต่เริ่มจนถึงกำหนดส่งมอบ" actions={mgmt && <ViewAsSelect engineers={engineers} value={subject} />} />
      <FilterBar
        searchPlaceholder="ค้นหางาน, ลูกค้า…"
        filters={[
          { name: "scope", label: "แสดง", defaultValue: "open", options: [{ value: "open", label: "งานที่ยังไม่ปิด" }, { value: "all", label: "ทุกงานที่มีกำหนดส่ง" }] },
          { name: "company", label: "บริษัท", options: companies.map((c) => ({ value: c.code, label: c.name })) },
        ]}
      />
      <div className="mb-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><Dot className="bg-primary" /> ตามกำหนด</span>
        <span className="flex items-center gap-1.5"><Dot className="bg-danger" /> ล่าช้า</span>
        <span className="flex items-center gap-1.5"><Dot className="bg-success" /> ส่งมอบ/ปิดแล้ว</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-0.5 bg-warning" /> วันนี้</span>
      </div>
      {jobs.length === 0 ? (
        <EmptyState title="ไม่มีงานที่มีกำหนดส่ง" hint="ระบุวันกำหนดส่งในหน้าแก้ไขงานเพื่อแสดงบน Timeline" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-card">
          <div className="min-w-[900px]">
            <div className="sticky top-0 grid grid-cols-[280px_1fr] border-b bg-card text-xs text-muted-foreground">
              <div className="px-4 py-2">งาน</div>
              <div className="relative h-8">
                {months.map((m) => (
                  <span key={m.key} className="absolute top-2 border-l pl-1" style={{ left: `${m.left}%` }}>
                    {fmtMonth(m.key)}
                  </span>
                ))}
              </div>
            </div>
            {[...groups.entries()].map(([owner, list]) => (
              <div key={owner}>
                <div className="border-b bg-muted/40 px-4 py-1.5 text-xs font-semibold">
                  {owner} <span className="font-normal text-muted-foreground">· {list.length} งาน</span>
                </div>
                {list.map((j) => {
                  const start = j.startDate ?? j.poDate ?? j.dueDate!;
                  const left = pct(start);
                  const width = Math.max(0.8, pct(j.dueDate!) - left);
                  const done = ["DELIVERED", "BILLED", "PAID"].includes(j.status);
                  const late = !done && j.dueDate! < today;
                  return (
                    <div key={j.id} className="grid grid-cols-[280px_1fr] border-b last:border-0 hover:bg-accent/30">
                      <Link href={`/jobs/${j.id}?tab=timeline`} className="min-w-0 px-4 py-2">
                        <div className="truncate text-sm font-medium">{j.title}</div>
                        <div className="truncate text-xs text-muted-foreground">
                          {j.company.code} · {j.customer.name} · {formatThb(num(j.value), { compact: true })}
                        </div>
                      </Link>
                      <div className="relative">
                        {months.map((m) => (
                          <span key={m.key} className="absolute inset-y-0 border-l border-dashed opacity-60" style={{ left: `${m.left}%` }} aria-hidden />
                        ))}
                        <span className="absolute inset-y-0 w-0.5 bg-warning" style={{ left: `${todayLeft}%` }} aria-hidden />
                        <div
                          className={cn("absolute top-1/2 h-5 -translate-y-1/2 overflow-hidden rounded-md", done ? "bg-success/25" : late ? "bg-danger/25" : "bg-primary/20")}
                          style={{ left: `${left}%`, width: `${width}%` }}
                          title={`${fmtDate(start)} → ${fmtDate(j.dueDate)} · ${j.progress}%`}
                        >
                          <div className={cn("h-full", done ? "bg-success" : late ? "bg-danger" : "bg-primary")} style={{ width: `${j.progress}%` }} />
                        </div>
                        <span
                          className={cn("absolute top-1/2 -translate-y-1/2 pl-1 text-[11px] whitespace-nowrap", late ? "text-danger" : "text-muted-foreground")}
                          style={{ left: `${Math.min(92, left + width)}%` }}
                        >
                          {fmtDate(j.dueDate)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
