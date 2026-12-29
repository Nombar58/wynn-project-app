import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, BriefcaseBusiness, CalendarClock, FileText, Mail, MapPin, Percent, Phone, TrendingUp, UserRound } from "lucide-react";
import { MonthChart } from "@/components/charts/charts";
import { CustomerDialog, DeleteCustomerButton } from "@/components/customers/customer-editor";
import { CardList, ListCard } from "@/components/shell/list";
import { EmptyState, KpiCard, KpiGrid, Panel, ProgressBar, StatusPill } from "@/components/shell/ui";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { canSeeCustomer } from "@/lib/customers/service";
import { prisma } from "@/lib/db";
import { summarizeCustomers } from "@/lib/domain/customers";
import { monthKey } from "@/lib/domain/metrics";
import { formatPct, formatThb, num } from "@/lib/domain/money";
import { JOB_STATUS, QUOTE_STATUS, fmtDate } from "@/lib/format";
import { startOfTodayUtc } from "@/lib/notifications";
import { pageScope, type SearchParams } from "@/lib/page-scope";
import { industryOptions } from "@/lib/queries/customers";
import { issueWhere, ownerWhere } from "@/lib/scope-core";

export const metadata: Metadata = { title: "ข้อมูลลูกค้า" };
const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const { id } = await params;
  const { viewer, subject, mgmt, subjectUser } = await pageScope(searchParams);
  const customer = await prisma.customer.findUnique({ where: { id } });
  if (!customer || !(await canSeeCustomer(viewer, id))) notFound();

  const own = ownerWhere(subject);
  const today = startOfTodayUtc();
  const year = today.getUTCFullYear();
  const [jobs, quotes, issues, companies, industries] = await Promise.all([
    prisma.job.findMany({
      where: { ...own, customerId: id },
      include: { company: { select: { id: true, code: true } }, owner: { select: { initials: true } } },
      orderBy: [{ poDate: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
    }),
    prisma.quotation.findMany({ where: { ...own, customerId: id }, include: { company: { select: { code: true } } }, orderBy: [{ status: "asc" }, { expectedClose: { sort: "asc", nulls: "last" } }] }),
    prisma.issue.findMany({
      where: { customerId: id, ...issueWhere(subject) },
      orderBy: [{ resolved: "asc" }, { dueDate: { sort: "asc", nulls: "last" } }],
    }),
    prisma.company.findMany({ orderBy: { code: "asc" }, select: { id: true, code: true, name: true } }),
    industryOptions(),
  ]);

  const stat = summarizeCustomers(
    jobs.map((j) => ({ customerId: id, companyId: j.companyId, value: num(j.value), cost: j.cost == null ? null : num(j.cost), poDate: j.poDate, status: j.status })),
    year,
  ).get(id);
  const live = jobs.filter((j) => j.status !== "CANCELLED");
  const overdue = live.filter((j) => (j.status === "NEW" || j.status === "IN_PROGRESS") && j.dueDate && j.dueDate < today);

  // last 12 months stacked by company
  const months = Array.from({ length: 12 }, (_, i) => monthKey(new Date(Date.UTC(year, today.getUTCMonth() - 11 + i, 1))));
  const monthly = months.map((m) => {
    const row: Record<string, unknown> = { month: m };
    for (const c of companies) row[c.code] = live.filter((j) => j.companyId === c.id && j.poDate && monthKey(j.poDate) === m).reduce((a, j) => a + num(j.value), 0);
    return row;
  });
  const usedCompanies = companies.filter((c) => live.some((j) => j.companyId === c.id));

  // totals by year
  const byYear = new Map<number, number>();
  for (const j of live) if (j.poDate) byYear.set(j.poDate.getUTCFullYear(), (byYear.get(j.poDate.getUTCFullYear()) ?? 0) + num(j.value));
  const yearList = [...byYear.entries()].sort((a, b) => b[0] - a[0]);
  const maxYear = Math.max(1, ...yearList.map(([, v]) => v));

  const asQ = mgmt && subject ? `as=${subject}` : "";
  const openQuotes = quotes.filter((q) => q.status === "OPEN");
  const info = [
    { icon: UserRound, label: "ผู้ติดต่อ", value: customer.contactName },
    { icon: Phone, label: "โทรศัพท์", value: customer.phone, href: customer.phone ? `tel:${customer.phone.replace(/[^\d+]/g, "")}` : undefined },
    { icon: Mail, label: "อีเมล", value: customer.email, href: customer.email ? `mailto:${customer.email}` : undefined },
    { icon: MapPin, label: "ที่อยู่", value: customer.address },
  ];

  return (
    <>
      <Link href={`/customers${asQ ? `?${asQ}` : ""}`} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> ลูกค้าทั้งหมด
      </Link>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight">{customer.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {customer.industry && <StatusPill tone="info">{customer.industry}</StatusPill>}
            {customer.taxId && <span>เลขผู้เสียภาษี {customer.taxId}</span>}
            {stat?.firstPo && <span>ลูกค้าตั้งแต่ {fmtDate(stat.firstPo)}</span>}
            {subject && subjectUser && <span>· เฉพาะงานของ {subjectUser.initials}</span>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <CustomerDialog
            edit
            industries={industries}
            values={{
              id: customer.id,
              name: customer.name,
              taxId: customer.taxId ?? "",
              industry: customer.industry ?? "",
              contactName: customer.contactName ?? "",
              phone: customer.phone ?? "",
              email: customer.email ?? "",
              address: customer.address ?? "",
              note: customer.note ?? "",
            }}
          />
          {mgmt && <DeleteCustomerButton id={customer.id} name={customer.name} />}
        </div>
      </div>

      <KpiGrid>
        <KpiCard title="ยอดรวมทั้งหมด" subtitle={`${stat?.jobs ?? 0} งาน (ก่อน VAT)`} icon={BriefcaseBusiness} value={formatThb(stat?.total ?? 0, { compact: true })} />
        <KpiCard
          title={`ยอดปี ${year}`}
          subtitle={`ปี ${year - 1}: ${formatThb(stat?.prevYearValue ?? 0, { compact: true })}`}
          icon={TrendingUp}
          value={formatThb(stat?.yearValue ?? 0, { compact: true })}
          badge={
            stat && stat.prevYearValue > 0 ? (
              <StatusPill tone={stat.yearValue >= stat.prevYearValue ? "good" : "bad"}>
                {stat.yearValue >= stat.prevYearValue ? "+" : "−"}
                {formatPct(Math.abs(stat.yearValue - stat.prevYearValue) / stat.prevYearValue)}
              </StatusPill>
            ) : undefined
          }
        />
        <KpiCard
          title="งานที่กำลังดำเนินการ"
          subtitle={`PO ล่าสุด ${fmtDate(stat?.lastPo ?? null)}`}
          icon={CalendarClock}
          value={stat?.openJobs ?? 0}
          suffix="งาน"
          badge={overdue.length ? <StatusPill tone="bad">ล่าช้า {overdue.length}</StatusPill> : undefined}
        />
        <KpiCard
          title="Margin เฉลี่ย"
          subtitle="จากงานที่กรอกต้นทุนแล้ว"
          icon={Percent}
          value={stat?.marginPct == null ? "—" : formatPct(stat.marginPct)}
          footer={openQuotes.length > 0 && <span>ใบเสนอราคาเปิด {openQuotes.length} ใบ · {formatThb(openQuotes.reduce((a, q) => a + num(q.value), 0), { compact: true })}</span>}
        />
      </KpiGrid>

      <div className="mt-4 grid gap-4 xl:grid-cols-5">
        <Panel title="ยอดสั่งซื้อ 12 เดือนล่าสุด" description="แยกตามบริษัทในกลุ่ม" icon={TrendingUp} className="xl:col-span-3">
          {usedCompanies.length ? (
            <MonthChart data={monthly} series={usedCompanies.map((c, i) => ({ key: c.code, label: c.name, color: COLORS[i % COLORS.length], stack: "a" }))} />
          ) : (
            <EmptyState title="ยังไม่มีงานกับลูกค้ารายนี้" />
          )}
        </Panel>
        <div className="grid gap-4 xl:col-span-2">
          <Panel title="ข้อมูลติดต่อ" icon={UserRound}>
            <dl className="space-y-2.5 text-sm">
              {info.map((x) => (
                <div key={x.label} className="flex gap-3">
                  <x.icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <dt className="sr-only">{x.label}</dt>
                  <dd className="min-w-0 break-words">
                    {x.value ? (
                      x.href ? (
                        <a href={x.href} className="hover:underline">
                          {x.value}
                        </a>
                      ) : (
                        <span className="whitespace-pre-line">{x.value}</span>
                      )
                    ) : (
                      <span className="text-muted-foreground">ยังไม่ระบุ{x.label}</span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            {customer.note && <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-sm whitespace-pre-line">{customer.note}</p>}
          </Panel>
          <Panel title="ยอดรายปี" icon={BriefcaseBusiness}>
            {yearList.length ? (
              <ul className="space-y-2.5">
                {yearList.map(([y, v]) => (
                  <li key={y} className="grid grid-cols-[3rem_1fr_auto] items-center gap-3 text-sm">
                    <span className="tabular-nums text-muted-foreground">{y}</span>
                    <ProgressBar value={(v / maxYear) * 100} />
                    <span className="tabular-nums">{formatThb(v, { compact: true })}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">ยังไม่มีข้อมูล</p>
            )}
          </Panel>
        </div>
      </div>

      <Panel
        title="งาน / Orders"
        description={`${jobs.length} งาน`}
        icon={BriefcaseBusiness}
        className="mt-4"
        actions={
          jobs.length > 15 && (
            <Link href={`/jobs?customer=${id}${asQ ? `&${asQ}` : ""}`} className="text-sm text-muted-foreground hover:text-foreground hover:underline">
              ดูทั้งหมด →
            </Link>
          )
        }
      >
        {jobs.length ? (
          <>
            <CardList>
              {jobs.slice(0, 15).map((j) => {
                const late = overdue.includes(j);
                return (
                  <ListCard
                    key={j.id}
                    title={j.title}
                    href={`/jobs/${j.id}`}
                    pills={
                      <>
                        <StatusPill tone={late ? "bad" : JOB_STATUS[j.status].tone}>{late ? "ล่าช้า" : JOB_STATUS[j.status].label}</StatusPill>
                        <span className="text-xs text-muted-foreground">{j.company.code} · {j.poNumber || "ไม่มีเลข PO"}</span>
                      </>
                    }
                    value={formatThb(num(j.value))}
                    meta={
                      <>
                        <span>PO {fmtDate(j.poDate)}</span>
                        <span className={late ? "font-medium text-danger" : ""}>กำหนดส่ง {fmtDate(j.dueDate)}</span>
                        <span>{j.owner?.initials ?? <span className="text-warning">ยังไม่ระบุผู้รับผิดชอบ</span>}</span>
                      </>
                    }
                  />
                );
              })}
            </CardList>
            <div className="-mx-5 -mb-5 hidden overflow-x-auto lg:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-5">งาน</TableHead>
                    <TableHead>วันที่ PO</TableHead>
                    <TableHead className="text-right">มูลค่า</TableHead>
                    <TableHead>กำหนดส่ง</TableHead>
                    <TableHead>สถานะ</TableHead>
                    <TableHead className="pr-5">ผู้รับผิดชอบ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {jobs.slice(0, 15).map((j) => {
                    const late = overdue.includes(j);
                    return (
                      <TableRow key={j.id}>
                        <TableCell className="max-w-[320px] pl-5">
                          <Link href={`/jobs/${j.id}`} className="block truncate font-medium hover:underline">
                            {j.title}
                          </Link>
                          <div className="text-xs text-muted-foreground">
                            {j.company.code} · {j.poNumber || "ไม่มีเลข PO"}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{fmtDate(j.poDate)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatThb(num(j.value))}</TableCell>
                        <TableCell className={late ? "font-medium whitespace-nowrap text-danger" : "whitespace-nowrap"}>{fmtDate(j.dueDate)}</TableCell>
                        <TableCell>
                          <StatusPill tone={late ? "bad" : JOB_STATUS[j.status].tone}>{late ? "ล่าช้า" : JOB_STATUS[j.status].label}</StatusPill>
                        </TableCell>
                        <TableCell className="pr-5">{j.owner?.initials ?? <span className="text-warning">ยังไม่ระบุ</span>}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </>
        ) : (
          <EmptyState title="ยังไม่มีงาน" />
        )}
      </Panel>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="ใบเสนอราคา" description={`${quotes.length} ใบ`} icon={FileText}>
          {quotes.length ? (
            <ul className="divide-y text-sm">
              {quotes.map((q) => (
                <li key={q.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <Link href={`/quotations?open=${q.id}`} className="block truncate font-medium hover:underline">
                      {q.title}
                    </Link>
                    <div className="text-xs text-muted-foreground">
                      {q.company.code} · {q.quoteNumber || "ไม่มีเลขที่"} · คาดปิด {fmtDate(q.expectedClose)}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="tabular-nums">{formatThb(num(q.value), { compact: true })}</span>
                    <StatusPill tone={QUOTE_STATUS[q.status].tone}>{QUOTE_STATUS[q.status].label}</StatusPill>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">ไม่มีใบเสนอราคา</p>
          )}
        </Panel>
        <Panel title="ปัญหา & Action" description={`${issues.filter((i) => !i.resolved).length} เรื่องที่ยังไม่ปิด`} icon={AlertTriangle}>
          {issues.length ? (
            <ul className="divide-y text-sm">
              {issues.map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <div className={i.resolved ? "text-muted-foreground line-through" : "font-medium"}>{i.topic}</div>
                    {i.solution && <div className="text-xs text-muted-foreground">{i.solution}</div>}
                  </div>
                  <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground">{fmtDate(i.dueDate)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">ไม่มีปัญหาที่บันทึกไว้</p>
          )}
        </Panel>
      </div>
    </>
  );
}
