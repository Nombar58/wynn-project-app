import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { FilterBar } from "@/components/shell/filter-bar";
import { CardList, ListCard } from "@/components/shell/list";
import { ScrollToToday } from "@/components/shell/scroll-to-today";
import { Dot, EmptyState, PageHeader, StatusPill } from "@/components/shell/ui";
import { ViewAsSelect } from "@/components/shell/view-as-select";
import { prisma } from "@/lib/db";
import { formatThb, num } from "@/lib/domain/money";
import { timelineRange } from "@/lib/domain/timeline";
import { JOB_STATUS, fmtDate, fmtMonth } from "@/lib/format";
import { startOfTodayUtc } from "@/lib/notifications";
import { pageScope, sp, type SearchParams } from "@/lib/page-scope";
import { ownerWhere } from "@/lib/scope-core";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Timeline" };
const DAY = 86_400_000;
const NAME_W = 280, MONTH_W = 120;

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

  const items = jobs.map((j) => {
    const due = j.dueDate!, start = j.startDate ?? j.poDate ?? due;
    const done = ["DELIVERED", "BILLED", "PAID"].includes(j.status);
    return { ...j, due, start, done, late: !done && due < today, days: Math.round((due.getTime() - today.getTime()) / DAY) };
  });
  const { from, to } = timelineRange(items, today);
  const total = to.getTime() - from.getTime();
  const pct = (d: Date) => Math.max(0, Math.min(100, ((d.getTime() - from.getTime()) / total) * 100));
  const months: { key: string; left: number }[] = [];
  for (let d = new Date(from); d < to; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    months.push({ key: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`, left: pct(d) });
  }
  const todayLeft = pct(today);

  const groups = new Map<string, typeof items>();
  for (const j of items) {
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
        <>
          <div className="space-y-5 lg:hidden">
            {[...groups.entries()].map(([owner, list]) => (
              <section key={owner}>
                <h2 className="mb-2 text-sm font-semibold">
                  {owner} <span className="font-normal text-muted-foreground">· {list.length} งาน</span>
                </h2>
                <CardList>
                  {list.map((j) => {
                    const span = j.due.getTime() - j.start.getTime();
                    const now = span > 0 ? Math.max(0, Math.min(100, ((today.getTime() - j.start.getTime()) / span) * 100)) : null;
                    return (
                      <ListCard
                        key={j.id}
                        title={j.title}
                        href={`/jobs/${j.id}?tab=timeline`}
                        sub={`${j.company.code} · ${j.customer.name}`}
                        value={
                          <StatusPill tone={j.done ? "good" : j.late ? "bad" : j.days <= 7 ? "warn" : "neutral"}>
                            {j.done ? JOB_STATUS[j.status].label : j.late ? `เลย ${-j.days} วัน` : j.days === 0 ? "วันนี้" : `อีก ${j.days} วัน`}
                          </StatusPill>
                        }
                      >
                        <div>
                          <div className="relative h-2 rounded-full bg-muted">
                            <div className={cn("h-full rounded-full", j.done ? "bg-success" : j.late ? "bg-danger" : "bg-primary")} style={{ width: `${j.progress}%` }} />
                            {now != null && !j.done && <span className="absolute -top-1 h-4 w-0.5 -translate-x-1/2 bg-warning" style={{ left: `${now}%` }} aria-hidden />}
                          </div>
                          <div className="mt-1.5 flex justify-between gap-2 text-xs text-muted-foreground">
                            <span>{fmtDate(j.start)}</span>
                            <span className="tabular-nums">{j.progress}%</span>
                            <span className={j.late ? "font-medium text-danger" : ""}>{fmtDate(j.due)}</span>
                          </div>
                        </div>
                      </ListCard>
                    );
                  })}
                </CardList>
              </section>
            ))}
          </div>
          <ScrollToToday offset={NAME_W} className="hidden max-h-[calc(100dvh-8rem)] overflow-auto rounded-2xl border bg-card lg:block">
            <div style={{ minWidth: NAME_W + months.length * MONTH_W }}>
              <div className="sticky top-0 z-20 grid grid-cols-[280px_1fr] border-b bg-card text-xs text-muted-foreground">
                <div className="sticky left-0 z-10 border-r bg-card px-4 py-2">งาน</div>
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
                  <div className="border-b bg-muted/40 py-1.5 text-xs font-semibold">
                    <span className="sticky left-0 px-4">
                      {owner} <span className="font-normal text-muted-foreground">· {list.length} งาน</span>
                    </span>
                  </div>
                  {list.map((j) => {
                    const left = pct(j.start);
                    const width = Math.max(0.8, pct(j.due) - left);
                    const before = j.due < from, after = j.due >= to;
                    return (
                      <div key={j.id} className="group grid grid-cols-[280px_1fr] border-b last:border-0 hover:bg-accent/30">
                        <Link href={`/jobs/${j.id}?tab=timeline`} className="sticky left-0 z-10 min-w-0 border-r bg-card px-4 py-2 group-hover:bg-accent">
                          <div className="truncate text-sm font-medium">{j.title}</div>
                          <div className="truncate text-xs text-muted-foreground">
                            {j.company.code} · {j.customer.name} · {formatThb(num(j.value), { compact: true })}
                          </div>
                        </Link>
                        <div className="relative overflow-hidden">
                          {months.map((m) => (
                            <span key={m.key} className="absolute inset-y-0 border-l border-dashed opacity-60" style={{ left: `${m.left}%` }} aria-hidden />
                          ))}
                          <span className="absolute inset-y-0 w-0.5 bg-warning" style={{ left: `${todayLeft}%` }} data-today aria-hidden />
                          {!before && (
                            <div
                              className={cn("absolute top-1/2 h-5 -translate-y-1/2 overflow-hidden rounded-md", j.done ? "bg-success/25" : j.late ? "bg-danger/25" : "bg-primary/20")}
                              style={{ left: `${Math.min(left, 99.2)}%`, width: `${width}%` }}
                              title={`${fmtDate(j.start)} → ${fmtDate(j.due)} · ${j.progress}%`}
                            >
                              <div className={cn("h-full", j.done ? "bg-success" : j.late ? "bg-danger" : "bg-primary")} style={{ width: `${j.progress}%` }} />
                            </div>
                          )}
                          <span
                            className={cn("absolute top-1/2 -translate-y-1/2 px-1 text-[11px] whitespace-nowrap", j.late ? "text-danger" : "text-muted-foreground", (after || left + width > 92) && "rounded bg-card/85")}
                            style={after || left + width > 92 ? { right: 0 } : { left: before ? 0 : `${left + width}%` }}
                          >
                            {before && "◂ "}
                            {fmtDate(j.due)}
                            {after && " ▸"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </ScrollToToday>
        </>
      )}
    </>
  );
}
