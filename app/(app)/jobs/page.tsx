import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { FilterBar } from "@/components/shell/filter-bar";
import { CardList, DataTable, LinkTabs, ListCard, SortHead } from "@/components/shell/list";
import { Pager } from "@/components/shell/pager";
import { EmptyState, PageHeader, ProgressBar, StatusPill } from "@/components/shell/ui";
import { ViewAsSelect } from "@/components/shell/view-as-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { nextSort, parseSort } from "@/lib/domain/sort";
import { prisma } from "@/lib/db";
import { marginOf } from "@/lib/domain/metrics";
import { formatPct, formatThb, num } from "@/lib/domain/money";
import { JOB_STATUS, JOB_TYPE, JOB_TYPE_NONE, fmtDate } from "@/lib/format";
import { startOfTodayUtc } from "@/lib/notifications";
import { pageScope, sp, type SearchParams } from "@/lib/page-scope";
import { ownerWhere } from "@/lib/scope-core";
import { jobStatusWhere, jobTypeWhere, productGroupWhere } from "@/lib/jobs/filters";
import { JOB_SORT, JOB_TABS, jobOrderBy, type JobSortKey } from "@/lib/jobs/list";
import { jobYears } from "@/lib/queries/customers";

export const metadata: Metadata = { title: "งาน / Orders" };
const PER_PAGE = 50;

export default async function JobsPage({ searchParams }: { searchParams: SearchParams }) {
  const { subject, mgmt, engineers, params } = await pageScope(searchParams);
  const q = sp(params.q), company = sp(params.company), status = sp(params.status), owner = sp(params.owner), year = sp(params.year), customer = sp(params.customer), type = sp(params.type), group = sp(params.group);
  const page = Math.max(1, Number(sp(params.page)) || 1);
  const today = startOfTodayUtc();

  const sort = parseSort(sp(params.sort), JOB_SORT, { col: "po", dir: "desc" });

  // everything but the status, so the tabs can count each status within the other filters
  const and: Prisma.JobWhereInput[] = [ownerWhere(subject), jobTypeWhere(type), productGroupWhere(group)];
  if (mgmt && !subject && owner) and.push({ ownerId: owner === "none" ? null : owner });
  if (company) and.push({ company: { code: company } });
  if (customer) and.push({ customerId: customer });
  if (year) and.push({ poDate: { gte: new Date(Date.UTC(+year, 0, 1)), lt: new Date(Date.UTC(+year + 1, 0, 1)) } });
  if (q) and.push({ OR: [{ title: { contains: q } }, { poNumber: { contains: q } }, { customer: { name: { contains: q } } }, { statusNote: { contains: q } }] });
  const within = (s: string): Prisma.JobWhereInput => ({ AND: [...and, jobStatusWhere(s, today)] });
  const where = within(status);

  const [companies, total, jobs, sum, yearRows, groups, tabCounts] = await Promise.all([
    prisma.company.findMany({ orderBy: { code: "asc" } }),
    prisma.job.count({ where }),
    prisma.job.findMany({
      where,
      include: { customer: true, company: true, productGroup: { select: { name: true } }, owner: { select: { initials: true } } },
      orderBy: jobOrderBy(sort),
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    prisma.job.aggregate({ where, _sum: { value: true } }),
    jobYears(),
    prisma.productGroup.findMany({ orderBy: [{ isOther: "asc" }, { name: "asc" }] }),
    Promise.all(JOB_TABS.map((t) => prisma.job.count({ where: within(t.status) }))),
  ]);
  const years = yearRows.map(String);
  const customerName = customer ? (await prisma.customer.findUnique({ where: { id: customer }, select: { name: true } }))?.name : null;
  const pages = Math.ceil(total / PER_PAGE);
  const keep = Object.fromEntries(Object.entries(params).filter(([k, v]) => k !== "page" && typeof v === "string")) as Record<string, string>;

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams({ ...keep, ...over });
    for (const [k, v] of Object.entries(over)) if (!v) p.delete(k);
    return `/jobs${p.size ? `?${p}` : ""}`;
  };
  const head = (col: JobSortKey, label: string, className?: string) => (
    <SortHead label={label} href={link({ sort: nextSort(sort, col, JOB_SORT) })} dir={sort.col === col ? sort.dir : undefined} className={className} />
  );
  const rows = jobs.map((j) => ({
    ...j,
    late: !!j.dueDate && j.dueDate < today && (j.status === "NEW" || j.status === "IN_PROGRESS"),
    kind: j.type ? (j.productGroup?.name ?? JOB_TYPE[j.type]) : null,
  }));
  const pill = (j: (typeof rows)[number]) => (
    <>
      <StatusPill tone={j.late ? "bad" : JOB_STATUS[j.status].tone}>{j.late ? "ล่าช้า" : JOB_STATUS[j.status].label}</StatusPill>
      {j.urgent && <StatusPill tone="bad">ด่วน</StatusPill>}
    </>
  );

  return (
    <>
      <PageHeader
        title="งาน / Orders"
        description={`${total} งาน · มูลค่ารวม ${formatThb(num(sum._sum.value))} (ก่อน VAT)`}
        actions={mgmt && <ViewAsSelect engineers={engineers} value={subject} />}
      />
      <LinkTabs label="มุมมองด่วน" tabs={JOB_TABS.map((t, i) => ({ href: link({ status: t.status }), label: t.label, count: tabCounts[i], active: status === t.status, alert: t.status === "OVERDUE" }))} />
      <FilterBar
        searchPlaceholder="ค้นหา PO, ลูกค้า, ชื่องาน…"
        chips={customerName ? [{ name: "customer", label: `ลูกค้า: ${customerName}` }] : []}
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
          {
            name: "sort",
            label: "เรียงตาม",
            sheetOnly: true,
            defaultValue: "po.desc",
            options: [
              { value: "po.desc", label: "วันรับ PO ล่าสุด" },
              { value: "due.asc", label: "กำหนดส่งใกล้สุด" },
              { value: "value.desc", label: "มูลค่ามากสุด" },
              { value: "progress.desc", label: "ความคืบหน้ามากสุด" },
              { value: "customer.asc", label: "ชื่อลูกค้า" },
            ],
          },
        ]}
      />
      {jobs.length === 0 ? (
        <EmptyState title="ไม่พบงาน" hint="ลองเปลี่ยนตัวกรอง หรือสร้างงานใหม่" />
      ) : (
        <>
          <CardList>
            {rows.map((j) => (
              <ListCard
                key={j.id}
                title={j.title}
                href={`/jobs/${j.id}`}
                sub={j.customer.name}
                pills={
                  <>
                    {pill(j)}
                    <span className="text-xs text-muted-foreground">{j.company.code} · {j.kind ?? `ประเภท${JOB_TYPE_NONE}`}</span>
                  </>
                }
                value={formatThb(num(j.value))}
                meta={
                  <>
                    <span className={j.late ? "font-medium text-danger" : ""}>กำหนดส่ง {fmtDate(j.dueDate)}</span>
                    <span>{j.owner?.initials ?? <span className="text-warning">ยังไม่ระบุผู้รับผิดชอบ</span>}</span>
                  </>
                }
              >
                <div className="flex items-center gap-2">
                  <ProgressBar value={j.progress} tone={j.progress >= 100 ? "good" : "info"} />
                  <span className="w-9 text-right text-xs tabular-nums">{j.progress}%</span>
                </div>
              </ListCard>
            ))}
          </CardList>
          <DataTable>
            <Table>
              <TableHeader>
                <TableRow>
                  {head("title", "งาน", "pl-4")}
                  {head("customer", "ลูกค้า")}
                  {head("value", "มูลค่า", "text-right")}
                  <TableHead className="text-right">Margin</TableHead>
                  {head("progress", "ความคืบหน้า", "w-32")}
                  {head("due", "กำหนดส่ง")}
                  {head("status", "สถานะ")}
                  {head("owner", "ผู้รับผิดชอบ", "pr-4")}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((j) => {
                  const m = marginOf(num(j.value), j.cost == null ? null : num(j.cost));
                  return (
                    <TableRow key={j.id}>
                      <TableCell className="max-w-[320px] pl-4 xl:w-full xl:max-w-0">
                        <Link href={`/jobs/${j.id}`} className="block truncate font-medium hover:underline">
                          {j.title}
                        </Link>
                        <div className="truncate text-xs text-muted-foreground">
                          {j.company.code} · {j.kind ?? <span className="text-warning">ประเภท{JOB_TYPE_NONE}</span>} · {j.poNumber || "ไม่มีเลข PO"} · {fmtDate(j.poDate)}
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
                      <TableCell className={j.late ? "font-medium text-danger" : ""}>{fmtDate(j.dueDate)}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          {pill(j)}
                        </div>
                      </TableCell>
                      <TableCell className="pr-4">{j.owner?.initials ?? <span className="text-warning">ยังไม่ระบุ</span>}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </DataTable>
        </>
      )}
      <Pager page={page} pages={pages} total={total} base="/jobs" params={keep} />
    </>
  );
}
