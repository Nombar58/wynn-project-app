import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Plus } from "lucide-react";
import { FilterBar } from "@/components/shell/filter-bar";
import { Pager } from "@/components/shell/pager";
import { EmptyState, PageHeader, ProgressBar, StatusPill } from "@/components/shell/ui";
import { ViewAsSelect } from "@/components/shell/view-as-select";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { prisma } from "@/lib/db";
import { marginOf } from "@/lib/domain/metrics";
import { formatPct, formatThb, num } from "@/lib/domain/money";
import { JOB_STATUS, JOB_TYPE, JOB_TYPE_NONE, fmtDate } from "@/lib/format";
import { startOfTodayUtc } from "@/lib/notifications";
import { pageScope, sp, type SearchParams } from "@/lib/page-scope";
import { ownerWhere } from "@/lib/scope-core";
import { jobStatusWhere, jobTypeWhere, productGroupWhere } from "@/lib/jobs/filters";
import { jobYears } from "@/lib/queries/customers";

export const metadata: Metadata = { title: "งาน / Orders" };
const PER_PAGE = 50;

export default async function JobsPage({ searchParams }: { searchParams: SearchParams }) {
  const { subject, mgmt, engineers, params } = await pageScope(searchParams);
  const q = sp(params.q), company = sp(params.company), status = sp(params.status), owner = sp(params.owner), year = sp(params.year), customer = sp(params.customer), type = sp(params.type), group = sp(params.group);
  const page = Math.max(1, Number(sp(params.page)) || 1);
  const today = startOfTodayUtc();

  const and: Prisma.JobWhereInput[] = [ownerWhere(subject), jobStatusWhere(status, today), jobTypeWhere(type), productGroupWhere(group)];
  if (mgmt && !subject && owner) and.push({ ownerId: owner === "none" ? null : owner });
  if (company) and.push({ company: { code: company } });
  if (customer) and.push({ customerId: customer });
  if (year) and.push({ poDate: { gte: new Date(Date.UTC(+year, 0, 1)), lt: new Date(Date.UTC(+year + 1, 0, 1)) } });
  if (q) and.push({ OR: [{ title: { contains: q } }, { poNumber: { contains: q } }, { customer: { name: { contains: q } } }, { statusNote: { contains: q } }] });
  const where: Prisma.JobWhereInput = { AND: and };

  const [companies, total, jobs, sum, yearRows, groups] = await Promise.all([
    prisma.company.findMany({ orderBy: { code: "asc" } }),
    prisma.job.count({ where }),
    prisma.job.findMany({
      where,
      include: { customer: true, company: true, productGroup: { select: { name: true } }, owner: { select: { initials: true } } },
      orderBy: [{ poDate: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    prisma.job.aggregate({ where, _sum: { value: true } }),
    jobYears(),
    prisma.productGroup.findMany({ orderBy: [{ isOther: "asc" }, { name: "asc" }] }),
  ]);
  const years = yearRows.map(String);
  const customerName = customer ? (await prisma.customer.findUnique({ where: { id: customer }, select: { name: true } }))?.name : null;
  const pages = Math.ceil(total / PER_PAGE);
  const keep = Object.fromEntries(Object.entries(params).filter(([k, v]) => k !== "page" && typeof v === "string")) as Record<string, string>;

  return (
    <>
      <PageHeader
        title="งาน / Orders"
        description={`${customerName ? `ลูกค้า ${customerName} · ` : ""}${total} งาน · มูลค่ารวม ${formatThb(num(sum._sum.value))} (ก่อน VAT)`}
        actions={
          <>
            {mgmt && <ViewAsSelect engineers={engineers} value={subject} />}
            <Button asChild className="h-9">
              <Link href="/jobs/new">
                <Plus className="size-4" aria-hidden /> งานใหม่
              </Link>
            </Button>
          </>
        }
      />
      <FilterBar
        searchPlaceholder="ค้นหา PO, ลูกค้า, ชื่องาน…"
        filters={[
          { name: "company", label: "บริษัท", options: companies.map((c) => ({ value: c.code, label: c.name })) },
          {
            name: "type",
            label: "ประเภท",
            options: [...Object.entries(JOB_TYPE).map(([value, label]) => ({ value, label })), { value: "NONE", label: JOB_TYPE_NONE }],
          },
          { name: "group", label: "กลุ่มสินค้า", options: [...groups.map((g) => ({ value: g.id, label: g.name })), { value: "NONE", label: "ยังไม่ระบุกลุ่ม" }] },
          {
            name: "status",
            label: "สถานะ",
            options: [
              { value: "OPEN", label: "ยังไม่ปิด (New + In progress)" },
              { value: "OVERDUE", label: "ล่าช้า (เลยกำหนดส่ง)" },
              { value: "DUE_SOON", label: "ส่งภายใน 14 วัน" },
              ...Object.entries(JOB_STATUS).map(([v, s]) => ({ value: v, label: s.label })),
            ],
          },
          ...(mgmt && !subject
            ? [{ name: "owner", label: "ผู้รับผิดชอบ", options: [{ value: "none", label: "ยังไม่ระบุ" }, ...engineers.map((e) => ({ value: e.id, label: e.initials }))] }]
            : []),
          { name: "year", label: "ปี", options: years.map((y) => ({ value: y, label: y })) },
        ]}
      />
      {jobs.length === 0 ? (
        <EmptyState title="ไม่พบงาน" hint="ลองเปลี่ยนตัวกรอง หรือสร้างงานใหม่" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">งาน</TableHead>
                <TableHead>ลูกค้า</TableHead>
                <TableHead className="text-right">มูลค่า</TableHead>
                <TableHead className="text-right">Margin</TableHead>
                <TableHead className="w-32">ความคืบหน้า</TableHead>
                <TableHead>กำหนดส่ง</TableHead>
                <TableHead>สถานะ</TableHead>
                <TableHead className="pr-4">ผู้รับผิดชอบ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobs.map((j) => {
                const late = j.dueDate && j.dueDate < today && (j.status === "NEW" || j.status === "IN_PROGRESS");
                const m = marginOf(num(j.value), j.cost == null ? null : num(j.cost));
                return (
                  <TableRow key={j.id}>
                    <TableCell className="max-w-[320px] pl-4">
                      <Link href={`/jobs/${j.id}`} className="block truncate font-medium hover:underline">
                        {j.title}
                      </Link>
                      <div className="truncate text-xs text-muted-foreground">
                        {j.company.code} · {j.type ? (j.productGroup?.name ?? JOB_TYPE[j.type]) : <span className="text-warning">ประเภท{JOB_TYPE_NONE}</span>} · {j.poNumber || "ไม่มีเลข PO"} · {fmtDate(j.poDate)}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[160px] truncate">{j.customer.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatThb(num(j.value))}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {m.marginPct == null ? <span className="text-muted-foreground">—</span> : formatPct(m.marginPct)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <ProgressBar value={j.progress} tone={j.progress >= 100 ? "good" : "info"} />
                        <span className="w-9 text-right text-xs tabular-nums">{j.progress}%</span>
                      </div>
                    </TableCell>
                    <TableCell className={late ? "font-medium text-danger" : ""}>{fmtDate(j.dueDate)}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <StatusPill tone={late ? "bad" : JOB_STATUS[j.status].tone}>{late ? "ล่าช้า" : JOB_STATUS[j.status].label}</StatusPill>
                        {j.urgent && <StatusPill tone="bad">ด่วน</StatusPill>}
                      </div>
                    </TableCell>
                    <TableCell className="pr-4">{j.owner?.initials ?? <span className="text-warning">ยังไม่ระบุ</span>}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      <Pager page={page} pages={pages} total={total} base="/jobs" params={keep} />
    </>
  );
}
