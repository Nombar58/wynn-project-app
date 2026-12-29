import type { Metadata } from "next";
import { LineChart, Target, TrendingUp } from "lucide-react";
import { MonthChart } from "@/components/charts/charts";
import { KpiCard, PageHeader, Panel, StatusPill } from "@/components/shell/ui";
import { ViewAsSelect } from "@/components/shell/view-as-select";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { prisma } from "@/lib/db";
import { cashInstallments } from "@/lib/queries/installments";
import { monthKey, weightedPipeline } from "@/lib/domain/metrics";
import { formatPct, formatThb, num } from "@/lib/domain/money";
import { fmtMonth } from "@/lib/format";
import { startOfTodayUtc } from "@/lib/notifications";
import { pageScope, type SearchParams } from "@/lib/page-scope";
import { ownerWhere } from "@/lib/scope-core";

export const metadata: Metadata = { title: "Forecast" };

export default async function ForecastPage({ searchParams }: { searchParams: SearchParams }) {
  const { subject, mgmt, engineers } = await pageScope(searchParams);
  const today = startOfTodayUtc();
  const year = today.getUTCFullYear();
  const own = ownerWhere(subject);
  const yStart = new Date(Date.UTC(year, 0, 1));
  // rolling: this year + next 6 months
  const horizonEnd = new Date(Date.UTC(year, today.getUTCMonth() + 7, 1));

  const [jobs, quotes, inst, targets] = await Promise.all([
    prisma.job.findMany({ where: { ...own, status: { not: "CANCELLED" }, poDate: { gte: yStart, lt: horizonEnd } }, select: { value: true, poDate: true } }),
    prisma.quotation.findMany({ where: { ...own, status: "OPEN" }, select: { value: true, probability: true, expectedClose: true, status: true } }),
    prisma.billingInstallment.findMany({ where: { job: own, ...cashInstallments, dueDate: { gte: yStart, lt: horizonEnd } }, select: { amount: true, dueDate: true } }),
    subject ? Promise.resolve([]) : prisma.target.findMany({ where: { year, month: null } }),
  ]);

  const annualTarget = targets.reduce((a, t) => a + num(t.amount), 0) || null;
  const monthlyTarget = annualTarget ? annualTarget / 12 : null;
  const curKey = monthKey(today);
  // overdue open quotes are rolled into the current month
  const pipe = weightedPipeline(
    quotes.map((q) => ({ value: num(q.value), probability: q.probability, status: q.status, expectedClose: q.expectedClose && q.expectedClose < today ? today : q.expectedClose })),
  );

  const months: string[] = [];
  for (let d = new Date(yStart); d < horizonEnd; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) months.push(monthKey(d));

  const rows = months.map((m) => {
    const actual = jobs.filter((j) => j.poDate && monthKey(j.poDate) === m).reduce((a, j) => a + num(j.value), 0);
    const weighted = m >= curKey ? (pipe.get(m) ?? 0) : 0;
    const billing = inst.filter((i) => i.dueDate && monthKey(i.dueDate) === m).reduce((a, i) => a + num(i.amount), 0);
    return { month: m, actual, weighted, forecast: actual + weighted, billing, target: m.startsWith(String(year)) ? monthlyTarget : null };
  });

  const ytd = rows.filter((r) => r.month.startsWith(String(year))).reduce((a, r) => a + r.actual, 0);
  const pipeThisYear = rows.filter((r) => r.month.startsWith(String(year))).reduce((a, r) => a + r.weighted, 0);
  const projected = ytd + pipeThisYear;
  const beyond = [...pipe.entries()].filter(([k]) => k >= monthKey(horizonEnd)).reduce((a, [, v]) => a + v, 0);

  return (
    <>
      <PageHeader title="Forecast" description={`คาดการณ์ยอดขาย = ยอดที่ได้ PO แล้ว + ใบเสนอราคา × % โอกาส (ตามเดือนที่คาดว่าจะปิด)`} actions={mgmt && <ViewAsSelect engineers={engineers} value={subject} />} />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title={`ยอดขายจริง ${year}`} icon={TrendingUp} value={formatThb(ytd, { compact: true })} footer={annualTarget ? <span>{formatPct(ytd / annualTarget)} ของเป้า</span> : undefined} />
        <KpiCard title="Pipeline ถ่วงน้ำหนัก (ปีนี้)" icon={LineChart} value={formatThb(pipeThisYear, { compact: true })} footer={beyond > 0 ? <span>หลังช่วงนี้อีก {formatThb(beyond, { compact: true })}</span> : undefined} />
        <KpiCard
          title="คาดการณ์สิ้นปี"
          icon={Target}
          value={formatThb(projected, { compact: true })}
          badge={annualTarget ? <StatusPill tone={projected >= annualTarget ? "good" : projected >= annualTarget * 0.8 ? "warn" : "bad"}>{formatPct(projected / annualTarget)}</StatusPill> : undefined}
          footer={annualTarget ? <span>เป้าทั้งปี {formatThb(annualTarget, { compact: true })}</span> : undefined}
        />
        <KpiCard title="ส่วนที่ยังขาด" value={annualTarget ? formatThb(Math.max(0, annualTarget - projected), { compact: true }) : "—"} footer={<span>ต้องหาโอกาสเพิ่มเพื่อให้ถึงเป้า</span>} />
      </div>
      <Panel title="ยอดขายจริง + Forecast รายเดือน" description="แท่งทึบ = ได้ PO แล้ว · แท่งซ้อน = Pipeline ถ่วงน้ำหนัก · เส้น = เป้ารายเดือน" icon={LineChart}>
        <MonthChart
          height={300}
          data={rows}
          series={[
            { key: "actual", label: "ได้ PO แล้ว", color: "var(--chart-1)", stack: "s" },
            { key: "weighted", label: "Pipeline ถ่วงน้ำหนัก", color: "var(--chart-2)", stack: "s" },
            ...(monthlyTarget ? [{ key: "target", label: "เป้ารายเดือน", color: "var(--chart-3)", type: "line" as const }] : []),
          ]}
        />
      </Panel>
      <Panel title="ตารางรายเดือน" className="mt-4">
        <div className="-mx-5 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">เดือน</TableHead>
                <TableHead className="text-right">ได้ PO แล้ว</TableHead>
                <TableHead className="text-right">Pipeline ถ่วงน้ำหนัก</TableHead>
                <TableHead className="text-right">Forecast</TableHead>
                {monthlyTarget && <TableHead className="text-right">เป้า</TableHead>}
                <TableHead className="pr-5 text-right">กำหนดรับเงิน</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.month} className={r.month === curKey ? "bg-primary/5" : ""}>
                  <TableCell className="pl-5">{fmtMonth(r.month)}{r.month === curKey && <span className="ml-2 text-xs text-primary">เดือนนี้</span>}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatThb(r.actual)}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.weighted ? formatThb(r.weighted) : "—"}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{formatThb(r.forecast)}</TableCell>
                  {monthlyTarget && (
                    <TableCell className="text-right tabular-nums">
                      {r.target == null ? "—" : <span className={r.forecast >= r.target ? "text-success" : "text-muted-foreground"}>{formatThb(r.target)}</span>}
                    </TableCell>
                  )}
                  <TableCell className="pr-5 text-right tabular-nums">{r.billing ? formatThb(r.billing) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell className="pl-5">รวม</TableCell>
                <TableCell className="text-right tabular-nums">{formatThb(rows.reduce((a, r) => a + r.actual, 0))}</TableCell>
                <TableCell className="text-right tabular-nums">{formatThb(rows.reduce((a, r) => a + r.weighted, 0))}</TableCell>
                <TableCell className="text-right tabular-nums">{formatThb(rows.reduce((a, r) => a + r.forecast, 0))}</TableCell>
                {monthlyTarget && <TableCell className="text-right tabular-nums">{formatThb(annualTarget)}</TableCell>}
                <TableCell className="pr-5 text-right tabular-nums">{formatThb(rows.reduce((a, r) => a + r.billing, 0))}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </div>
      </Panel>
    </>
  );
}
