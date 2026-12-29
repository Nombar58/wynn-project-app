import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Banknote, BriefcaseBusiness, Building2, FileText, Package, Target, TrendingUp, Trophy, Users } from "lucide-react";
import { MonthChart, Sparkline } from "@/components/charts/charts";
import { TopProducts } from "@/components/dashboard/top-products";
import { SegmentMeter } from "@/components/shell/segment-meter";
import { Dot, EmptyState, KpiCard, KpiGrid, PageHeader, Panel, ProgressBar, StatusPill } from "@/components/shell/ui";
import { ViewAsSelect } from "@/components/shell/view-as-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatPct, formatThb } from "@/lib/domain/money";
import { ACHIEVEMENT_TONE, JOB_TYPE, JOB_TYPE_NONE, fmtDate } from "@/lib/format";
import { startOfTodayUtc } from "@/lib/notifications";
import { pageScope, type SearchParams } from "@/lib/page-scope";
import { getDashboard } from "@/lib/queries/dashboard";

export const metadata: Metadata = { title: "แดชบอร์ด" };

export default async function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  const { viewer, subject, mgmt, engineers, subjectUser } = await pageScope(searchParams);
  const today = startOfTodayUtc();
  const d = await getDashboard(subject, today.getUTCFullYear(), today);
  const k = d.kpis;
  const asQuery = mgmt && subject ? `?as=${subject}` : "";
  const overview = subject === null;

  const heading = overview ? "ภาพรวมกลุ่มบริษัท" : subjectUser && subject !== viewer.id ? `แดชบอร์ดของ ${subjectUser.initials}` : "แดชบอร์ดของฉัน";
  const desc = overview
    ? `ยอดขายปี ${d.year} ทุกบริษัท · ข้อมูล ณ ${fmtDate(today)}`
    : `เฉพาะงานที่รับผิดชอบ · ปี ${d.year} · ข้อมูล ณ ${fmtDate(today)}`;

  return (
    <>
      <PageHeader title={heading} description={desc} actions={mgmt && <ViewAsSelect engineers={engineers} value={subject} />} />

      <KpiGrid>
        <KpiCard
          title="ยอดขายปีนี้"
          subtitle={k.target ? `เป้าหมาย ${formatThb(k.target, { compact: true })}` : `${k.jobsCount} PO ปีนี้ (ก่อน VAT)`}
          icon={TrendingUp}
          value={formatThb(k.sales, { compact: true })}
          badge={
            k.achievementPct != null && (
              <StatusPill tone={k.proratedTarget && k.sales >= k.proratedTarget ? "good" : k.sales >= (k.proratedTarget ?? 0) * 0.5 ? "warn" : "bad"}>
                {formatPct(k.achievementPct)}
              </StatusPill>
            )
          }
          chart={
            k.target ? (
              <SegmentMeter ratio={k.sales / k.target} label={`ทำได้ ${formatPct(k.achievementPct)} ของเป้าทั้งปี`} />
            ) : (
              <Sparkline data={d.monthly.map((m) => m.sales)} />
            )
          }
          footer={
            k.proratedTarget != null ? (
              <>
                <span>เป้าตามสัดส่วนเวลา {formatThb(k.proratedTarget, { compact: true })}</span>
                <span>ขาด {formatThb(Math.max(0, (k.target ?? 0) - k.sales), { compact: true })}</span>
              </>
            ) : undefined
          }
        />
        <KpiCard
          title="งานที่กำลังดำเนินการ"
          subtitle="New + In progress"
          icon={BriefcaseBusiness}
          value={k.openJobs}
          suffix="งาน"
          badge={k.overdueJobs > 0 ? <StatusPill tone="bad">ล่าช้า {k.overdueJobs}</StatusPill> : <StatusPill tone="good">ตรงเวลา</StatusPill>}
          footer={
            <>
              <span className="flex items-center gap-1.5">
                <Dot className="bg-danger" /> ล่าช้า {k.overdueJobs}
              </span>
              <span className="flex items-center gap-1.5">
                <Dot className="bg-primary" /> ตามกำหนด {k.openJobs - k.overdueJobs}
              </span>
              {k.unassigned > 0 && (
                <Link href="/jobs?owner=none" className="flex items-center gap-1.5 text-warning hover:underline">
                  <Dot className="bg-warning" /> ยังไม่มีผู้รับผิดชอบ {k.unassigned}
                </Link>
              )}
            </>
          }
        />
        <KpiCard
          title="Pipeline (ถ่วงน้ำหนัก)"
          subtitle={`${k.openQuotes} ใบเสนอราคาที่ติดตาม`}
          icon={FileText}
          value={formatThb(k.weightedPipeline, { compact: true })}
          footer={
            <>
              <span>มูลค่ารวม {formatThb(k.pipeline, { compact: true })}</span>
              <span>Margin {k.marginPct == null ? "—" : formatPct(k.marginPct)}</span>
            </>
          }
        />
        <KpiCard
          title="เงินเข้า 30 วันข้างหน้า"
          subtitle="จากงวดวางบิลที่ยังไม่ได้รับ"
          icon={Banknote}
          value={formatThb(k.cashNext30, { compact: true })}
          badge={k.cashOverdue > 0 ? <StatusPill tone="bad">ค้างรับ {formatThb(k.cashOverdue, { compact: true })}</StatusPill> : undefined}
          footer={<Link href={`/cashflow${asQuery}`} className="hover:text-foreground hover:underline">ดู Cash Flow →</Link>}
        />
      </KpiGrid>

      <Panel
        title="ต้องติดตาม"
        description="งานล่าช้า และงานที่ครบกำหนดใน 14 วัน"
        icon={AlertTriangle}
        className="mt-4"
        actions={<Link href={`/timeline${asQuery}`} className="text-xs whitespace-nowrap text-muted-foreground hover:text-foreground">Timeline →</Link>}
      >
        {d.dueSoon.length === 0 ? (
          <EmptyState title="ไม่มีงานที่ใกล้ถึงกำหนด" hint="งานที่มีวันกำหนดส่งภายใน 14 วันจะแสดงที่นี่" />
        ) : (
          <ul className="grid gap-x-8 divide-y lg:grid-cols-2 lg:divide-y-0">
            {d.dueSoon.map((j) => (
              <li key={j.id}>
                <Link href={`/jobs/${j.id}`} className="flex items-center gap-3 py-2.5 hover:bg-accent/40">
                  <Dot className={j.late ? "bg-danger" : "bg-warning"} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{j.title}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {j.company} · {j.customer} {j.owner && `· ${j.owner}`}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={j.late ? "text-xs font-medium text-danger" : "text-xs"}>{fmtDate(j.dueDate)}</div>
                    <div className="text-xs text-muted-foreground tabular-nums">{formatThb(j.value, { compact: true })}</div>
                  </div>
                  <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="mt-4 grid gap-4 xl:grid-cols-5">
        <Panel title="ยอดขายรายเดือน" description={k.target ? "เทียบเป้ารายเดือน (เป้าทั้งปี ÷ 12)" : "ตามวันที่รับ PO"} icon={TrendingUp} className="xl:col-span-3">
          <MonthChart
            data={d.monthly}
            series={[
              { key: "sales", label: "ยอดขาย", color: "var(--chart-1)" },
              ...(k.target ? [{ key: "target", label: "เป้ารายเดือน", color: "var(--chart-3)", type: "line" as const }] : []),
            ]}
          />
        </Panel>

        <Panel title={overview ? "ยอดขายเทียบเป้าหมาย" : "ยอดขายแยกบริษัท"} description="Sales Performance" icon={Building2} className="xl:col-span-2">
          <ul className="space-y-4">
            {d.byCompany.map((c) => (
              <li key={c.id}>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium">{c.name}</span>
                  <span className="flex items-center gap-2">
                    <span className="tabular-nums">{formatThb(c.actual, { compact: true })}</span>
                    {overview && c.status && <StatusPill tone={ACHIEVEMENT_TONE[c.status]}>{c.status}</StatusPill>}
                  </span>
                </div>
                {overview && c.target > 0 ? (
                  <>
                    <ProgressBar value={(c.pct ?? 0) * 100} tone={ACHIEVEMENT_TONE[c.status ?? ""] ?? "info"} />
                    <div className="mt-1 flex justify-between text-xs text-muted-foreground">
                      <span>{formatPct(c.pct)} ของเป้า {formatThb(c.target, { compact: true })}</span>
                      <span>{c.gap > 0 ? `ขาด ${formatThb(c.gap, { compact: true })}` : `เกินเป้า ${formatThb(-c.gap, { compact: true })}`}</span>
                    </div>
                  </>
                ) : (
                  <ProgressBar value={k.sales ? (c.actual / k.sales) * 100 : 0} />
                )}
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel title="สินค้า / บริการ" description={`ยอดขายและ Margin แยกตามประเภทงาน ปี ${d.year}`} icon={Package} className="mt-4">
        <ul className="grid gap-x-8 gap-y-5 md:grid-flow-col md:auto-cols-fr">
          {d.byType.map((t) => (
            <li key={t.type ?? "NONE"}>
              <div className="flex items-baseline justify-between gap-2">
                <Link href={`/jobs?type=${t.type ?? "NONE"}&year=${d.year}${mgmt && subject ? `&as=${subject}` : ""}`} className="text-sm font-medium hover:underline">
                  {t.type ? JOB_TYPE[t.type] : JOB_TYPE_NONE}
                </Link>
                <span className="text-xs text-muted-foreground tabular-nums">{t.jobs} งาน</span>
              </div>
              <div className="mt-1 mb-2 flex items-baseline justify-between gap-2">
                <span className="text-xl font-semibold tabular-nums">{formatThb(t.sales, { compact: true })}</span>
                <span className="text-sm tabular-nums">{formatPct(t.share)}</span>
              </div>
              <ProgressBar value={t.share * 100} />
              <div className="mt-1.5 text-xs text-muted-foreground">
                {t.marginPct == null ? "Margin — (ยังไม่ได้กรอกต้นทุน)" : `Margin ${formatPct(t.marginPct)} · จาก ${t.costedJobs} งานที่มีต้นทุน`}
              </div>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="สินค้าขายดี" description={`จัดอันดับกลุ่มสินค้า ปี ${d.year} (ยอดก่อน VAT ไม่รวมบริการ)`} icon={Trophy} className="mt-4">
        {d.products.length === 0 ? (
          <EmptyState title="ยังไม่มียอดขายสินค้าในปีนี้" />
        ) : (
          <TopProducts products={d.products} query={`&year=${d.year}${mgmt && subject ? `&as=${subject}` : ""}`} />
        )}
      </Panel>

      <div className="mt-4">
        {overview ? (
          <Panel title="ผลงาน Sale Engineer" description="คลิกเพื่อดูแดชบอร์ดของแต่ละคน" icon={Users}>
            <ul className="divide-y lg:hidden">
              {d.byEngineer.map((e) => (
                <li key={e.id}>
                  <Link href={`/?as=${e.id}`} className="flex items-center gap-3 py-2.5">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/12 text-xs font-semibold text-primary">{e.initials}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{e.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        งานเปิด {e.openJobs} {e.overdue > 0 && <span className="font-medium text-danger">· ล่าช้า {e.overdue}</span>} · Pipeline {formatThb(e.pipeline, { compact: true })}
                      </span>
                    </span>
                    <span className="text-sm font-semibold tabular-nums">{formatThb(e.sales, { compact: true })}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="-mx-5 hidden overflow-x-auto lg:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-5">ผู้รับผิดชอบ</TableHead>
                    <TableHead className="text-right">ยอดขายปีนี้</TableHead>
                    <TableHead className="text-right">งานเปิด</TableHead>
                    <TableHead className="text-right">ล่าช้า</TableHead>
                    <TableHead className="pr-5 text-right">Pipeline</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {d.byEngineer.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="pl-5">
                        <Link href={`/?as=${e.id}`} className="flex items-center gap-2 font-medium hover:underline">
                          <span className="flex size-7 items-center justify-center rounded-full bg-primary/12 text-xs font-semibold text-primary">{e.initials}</span>
                          {e.name}
                        </Link>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatThb(e.sales, { compact: true })}</TableCell>
                      <TableCell className="text-right tabular-nums">{e.openJobs}</TableCell>
                      <TableCell className="text-right">{e.overdue > 0 ? <StatusPill tone="bad">{e.overdue}</StatusPill> : <span className="text-muted-foreground">0</span>}</TableCell>
                      <TableCell className="pr-5 text-right tabular-nums">{formatThb(e.pipeline, { compact: true })}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Panel>
        ) : (
          <Panel title="ใบเสนอราคาที่ติดตาม" description="เรียงตามมูลค่า" icon={Target} actions={<Link href={`/quotations${asQuery}`} className="text-xs whitespace-nowrap text-muted-foreground hover:text-foreground">ทั้งหมด →</Link>}>
            <QuoteList quotes={d.topQuotes} />
          </Panel>
        )}

      </div>

      {overview && (
        <Panel title="ใบเสนอราคามูลค่าสูง" description="ใบเสนอราคาที่กำลังติดตาม" icon={Target} className="mt-4" actions={<Link href="/quotations" className="text-xs whitespace-nowrap text-muted-foreground hover:text-foreground">ทั้งหมด →</Link>}>
          <QuoteList quotes={d.topQuotes} />
        </Panel>
      )}
    </>
  );
}

function QuoteList({ quotes }: { quotes: { id: string; title: string; customer: string; owner: string | null; value: number; probability: number; expectedClose: Date | null }[] }) {
  if (!quotes.length) return <EmptyState title="ยังไม่มีใบเสนอราคาที่ติดตาม" />;
  return (
    <ul className="grid gap-3 max-sm:[&>li:nth-child(n+4)]:hidden sm:grid-cols-2 lg:grid-cols-3">
      {quotes.map((q) => (
        <li key={q.id} className="rounded-xl border p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{q.title}</div>
              <div className="truncate text-xs text-muted-foreground">
                {q.customer} {q.owner && `· ${q.owner}`}
              </div>
            </div>
            <StatusPill tone={q.probability >= 70 ? "good" : q.probability >= 40 ? "warn" : "neutral"}>{q.probability}%</StatusPill>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-base font-semibold tabular-nums">{formatThb(q.value, { compact: true })}</span>
            <span className="text-xs text-muted-foreground">คาดปิด {fmtDate(q.expectedClose)}</span>
          </div>
          <div className="mt-2">
            <ProgressBar value={q.probability} />
          </div>
        </li>
      ))}
    </ul>
  );
}
