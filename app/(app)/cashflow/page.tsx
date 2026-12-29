import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Banknote, CalendarClock, Wallet } from "lucide-react";
import { MonthChart } from "@/components/charts/charts";
import { InstallmentDialog } from "@/components/jobs/job-editors";
import { EmptyState, KpiCard, KpiGrid, PageHeader, Panel, StatusPill } from "@/components/shell/ui";
import { ViewAsSelect } from "@/components/shell/view-as-select";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { prisma } from "@/lib/db";
import { cashInstallments } from "@/lib/queries/installments";
import { cashflowByMonth, monthKey } from "@/lib/domain/metrics";
import { formatThb, num } from "@/lib/domain/money";
import { fmtDate } from "@/lib/format";
import { startOfTodayUtc } from "@/lib/notifications";
import { pageScope, type SearchParams } from "@/lib/page-scope";
import { ownerWhere } from "@/lib/scope-core";

export const metadata: Metadata = { title: "Cash Flow" };
const DAY = 86_400_000;

export default async function CashflowPage({ searchParams }: { searchParams: SearchParams }) {
  const { subject, mgmt, engineers } = await pageScope(searchParams);
  const today = startOfTodayUtc();
  const own = ownerWhere(subject);

  const [inst, openJobs] = await Promise.all([
    prisma.billingInstallment.findMany({
      where: { job: own, ...cashInstallments },
      include: { job: { select: { id: true, title: true, customer: { select: { name: true } }, owner: { select: { initials: true } } } } },
      orderBy: { dueDate: "asc" },
    }),
    prisma.job.findMany({
      where: { ...own, status: { in: ["NEW", "IN_PROGRESS", "DELIVERED", "BILLED"] } },
      select: { id: true, title: true, value: true, vat: true, customer: { select: { name: true } }, installments: { select: { amount: true } } },
    }),
  ]);

  const rows = inst.map((i) => ({ ...i, amt: num(i.amount) }));
  const unpaid = rows.filter((i) => i.status !== "PAID");
  const overdue = unpaid.filter((i) => i.dueDate && i.dueDate < today);
  const within = (days: number) => unpaid.filter((i) => i.dueDate && i.dueDate >= today && i.dueDate.getTime() < today.getTime() + days * DAY).reduce((a, i) => a + i.amt, 0);
  const sum = (xs: { amt: number }[]) => xs.reduce((a, i) => a + i.amt, 0);
  const receivedThisMonth = rows.filter((i) => i.status === "PAID" && i.paidDate && monthKey(i.paidDate) === monthKey(today));

  const chartFrom = monthKey(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 5, 1)));
  const chartTo = monthKey(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 6, 1)));
  const monthly = cashflowByMonth(rows.map((i) => ({ amount: i.amt, dueDate: i.dueDate, paidDate: i.status === "PAID" ? i.paidDate : null }))).filter((m) => m.month >= chartFrom && m.month <= chartTo);

  const unscheduled = openJobs
    .map((j) => ({ ...j, gap: num(j.value) + num(j.vat) - j.installments.reduce((a, x) => a + num(x.amount), 0) }))
    .filter((j) => j.gap > 1)
    .sort((a, b) => b.gap - a.gap);

  const planRow = (j: (typeof unscheduled)[number]) => (
    <li key={j.id} className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <Link href={`/jobs/${j.id}?tab=billing`} className="block truncate text-sm font-medium hover:underline">{j.title}</Link>
        <div className="truncate text-xs text-muted-foreground">
          {j.customer.name} · <span className="tabular-nums">{formatThb(j.gap)}</span>
          {j.installments.length > 0 && " (ส่วนที่เหลือ)"}
        </div>
      </div>
      <InstallmentDialog jobId={j.id} suggested={Math.round(j.gap * 100) / 100} trigger={<Button variant="outline" className="h-9 shrink-0" aria-label={`วางงวด ${j.title}`}>วางงวด</Button>} />
    </li>
  );

  return (
    <>
      <PageHeader title="Cash Flow" description="กระแสเงินสดรับจากงวดวางบิลของแต่ละงาน (รวม VAT)" actions={mgmt && <ViewAsSelect engineers={engineers} value={subject} />} />
      <KpiGrid className="mb-4">
        <KpiCard title="ค้างรับเลยกำหนด" icon={AlertTriangle} value={formatThb(sum(overdue), { compact: true })} badge={overdue.length ? <StatusPill tone="bad">{overdue.length} งวด</StatusPill> : <StatusPill tone="good">ไม่มี</StatusPill>} />
        <KpiCard title="เข้าใน 30 วัน" icon={CalendarClock} value={formatThb(within(30), { compact: true })} footer={<><span>60 วัน {formatThb(within(60), { compact: true })}</span><span>90 วัน {formatThb(within(90), { compact: true })}</span></>} />
        <KpiCard title="รับแล้วเดือนนี้" icon={Wallet} value={formatThb(sum(receivedThisMonth), { compact: true })} />
        <KpiCard title="ยังไม่ได้วางงวดเก็บเงิน" icon={Banknote} value={formatThb(unscheduled.reduce((a, j) => a + j.gap, 0), { compact: true })} footer={<span>{unscheduled.length} งานที่ยังเปิดอยู่</span>} />
      </KpiGrid>

      {unscheduled.length > 0 && (
        <Panel title="งานที่ยังไม่ได้วางงวดเก็บเงิน" description={`${unscheduled.length} งาน · ยังไม่อยู่ในกราฟและแจ้งเตือนรับเงินจนกว่าจะวางงวด`} icon={Banknote} className="mb-4">
          <ul className="divide-y">{unscheduled.slice(0, 5).map(planRow)}</ul>
          {unscheduled.length > 5 && (
            <details className="group border-t">
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-primary">
                <span className="group-open:hidden">ดูอีก {unscheduled.length - 5} งาน</span>
                <span className="hidden group-open:inline">ย่อรายการ</span>
              </summary>
              <ul className="divide-y">{unscheduled.slice(5).map(planRow)}</ul>
            </details>
          )}
        </Panel>
      )}

      <Panel title="คาดว่าจะได้รับ vs รับจริง" description="ตามวันครบกำหนด / วันที่รับเงินจริง" icon={Banknote}>
        {monthly.length ? (
          <MonthChart
            data={monthly}
            series={[
              { key: "expected", label: "ครบกำหนดรับ", color: "var(--chart-1)" },
              { key: "received", label: "รับจริง", color: "var(--chart-2)" },
            ]}
          />
        ) : (
          <EmptyState title="ยังไม่มีงวดวางบิล" hint="เพิ่มงวดวางบิลในหน้ารายละเอียดงาน (แท็บ “วางบิล & Cash Flow”) เพื่อให้กราฟนี้แสดงข้อมูล" />
        )}
      </Panel>

        <Panel title="ค้างรับ & กำลังจะครบกำหนด" description="งวดที่ยังไม่ได้รับเงิน" icon={CalendarClock} className="mt-4">
          {unpaid.length === 0 ? (
            <EmptyState title="ไม่มีงวดค้างรับ" />
          ) : (
            <div className="-mx-5 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-5">งาน / งวด</TableHead>
                    <TableHead>ครบกำหนด</TableHead>
                    <TableHead className="pr-5 text-right">จำนวนเงิน</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {unpaid.slice(0, 15).map((i) => {
                    const late = i.dueDate && i.dueDate < today;
                    return (
                      <TableRow key={i.id}>
                        <TableCell className="w-full max-w-0 pl-5">
                          <Link href={`/jobs/${i.job.id}?tab=billing`} className="block truncate font-medium hover:underline">{i.job.title}</Link>
                          <div className="truncate text-xs text-muted-foreground">{i.label} · {i.job.customer.name} {i.job.owner && `· ${i.job.owner.initials}`}</div>
                        </TableCell>
                        <TableCell className={late ? "font-medium text-danger" : ""}>{fmtDate(i.dueDate)}</TableCell>
                        <TableCell className="pr-5 text-right tabular-nums">{formatThb(i.amt)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </Panel>
    </>
  );
}
