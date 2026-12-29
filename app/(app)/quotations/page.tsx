import type { Metadata } from "next";
import type { Prisma, QuoteStatus } from "@prisma/client";
import { FileText, Users } from "lucide-react";
import { LateQuotes } from "@/components/quotations/late-quotes";
import { QuoteDialog, QuoteRowActions } from "@/components/quotations/quote-editor";
import { FilterBar } from "@/components/shell/filter-bar";
import { CardList, DataTable, ListCard } from "@/components/shell/list";
import { EmptyState, KpiCard, KpiGrid, PageHeader, Panel, ProgressBar, StatusPill } from "@/components/shell/ui";
import { ViewAsSelect } from "@/components/shell/view-as-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { prisma } from "@/lib/db";
import { formatThb, num } from "@/lib/domain/money";
import { QUOTE_STATUS, fmtDate, toInputDate } from "@/lib/format";
import { startOfTodayUtc } from "@/lib/notifications";
import { pageScope, sp, type SearchParams } from "@/lib/page-scope";
import { ownerWhere } from "@/lib/scope-core";
import { jobFormOptions } from "../jobs/form-options";

export const metadata: Metadata = { title: "ใบเสนอราคา" };

export default async function QuotationsPage({ searchParams }: { searchParams: SearchParams }) {
  const { subject, mgmt, engineers, params } = await pageScope(searchParams);
  const q = sp(params.q), company = sp(params.company), openId = sp(params.open);
  const status = sp(params.status) || (openId ? "ALL" : "OPEN");
  const today = startOfTodayUtc();

  const where: Prisma.QuotationWhereInput = { ...ownerWhere(subject) };
  if (company) where.company = { code: company };
  if (status !== "ALL") where.status = status as QuoteStatus;
  if (q) where.OR = [{ title: { contains: q } }, { quoteNumber: { contains: q } }, { customer: { name: { contains: q } } }, { note: { contains: q } }];

  const [quotes, opts, allOpen] = await Promise.all([
    prisma.quotation.findMany({
      where,
      include: { customer: true, company: true, owner: { select: { initials: true } } },
      orderBy: [{ status: "asc" }, { expectedClose: { sort: "asc", nulls: "last" } }],
    }),
    jobFormOptions(),
    prisma.quotation.findMany({ where: { ...ownerWhere(subject), status: "OPEN" }, include: { company: true, owner: true, customer: { select: { name: true } } }, orderBy: { expectedClose: "asc" } }),
  ]);

  const total = allOpen.reduce((a, x) => a + num(x.value), 0);
  const weighted = allOpen.reduce((a, x) => a + (num(x.value) * x.probability) / 100, 0);
  const hot = allOpen.filter((x) => x.probability >= 70);
  const overdue = allOpen.filter((x) => x.expectedClose && x.expectedClose < today);

  // §3.2 summary: engineer × company count & value (open)
  const companyCodes = opts.companies.length ? (await prisma.company.findMany({ orderBy: { code: "asc" }, select: { code: true, name: true } })) : [];
  const owners = [...new Set(allOpen.map((x) => x.owner?.initials ?? "—"))].sort();
  const cell = (o: string, c: string) => allOpen.filter((x) => (x.owner?.initials ?? "—") === o && x.company.code === c);

  const qopts = { ...opts, canAssign: mgmt };
  const rows = quotes.map((x) => ({
    ...x,
    late: x.status === "OPEN" && !!x.expectedClose && x.expectedClose < today,
    values: {
      id: x.id,
      companyId: x.companyId,
      customerName: x.customer.name,
      ownerId: x.ownerId ?? "none",
      quoteNumber: x.quoteNumber,
      title: x.title,
      value: String(x.value),
      quoteDate: toInputDate(x.quoteDate),
      expectedClose: toInputDate(x.expectedClose),
      probability: String(x.probability),
      note: x.note,
    },
  }));
  const opened = rows.find((x) => x.id === openId);
  const chance = (x: (typeof rows)[number]) => (
    <div className="flex min-w-28 items-center gap-2">
      <ProgressBar value={x.probability} tone={x.probability >= 70 ? "good" : x.probability >= 40 ? "warn" : "neutral"} />
      <span className="w-9 text-right text-xs tabular-nums">{x.probability}%</span>
    </div>
  );

  return (
    <>
      <PageHeader
        title="ใบเสนอราคา"
        description="ติดตามโอกาสการขาย (Pipeline) และงานใกล้ปิด Order"
        actions={
          <>
            {mgmt && <ViewAsSelect engineers={engineers} value={subject} />}
            <QuoteDialog opts={qopts} />
          </>
        }
      />
      {overdue.length > 0 && (
        <LateQuotes
          quotes={overdue.map((x) => ({ id: x.id, title: x.title, customer: x.customer.name, owner: x.owner?.initials ?? null, value: num(x.value), close: toInputDate(x.expectedClose), closeLabel: fmtDate(x.expectedClose) }))}
        />
      )}
      {opened && <QuoteDialog key={opened.id} values={opened.values} opts={qopts} trigger={null} defaultOpen />}
      <KpiGrid className="mb-4">
        <KpiCard title="กำลังติดตาม" icon={FileText} value={allOpen.length} suffix="ใบ" footer={<span>มูลค่ารวม {formatThb(total, { compact: true })}</span>} />
        <KpiCard title="Pipeline ถ่วงน้ำหนัก" value={formatThb(weighted, { compact: true })} footer={<span>มูลค่า × % โอกาส</span>} />
        <KpiCard title="โอกาสสูง (≥70%)" value={hot.length} suffix="ใบ" footer={<span>{formatThb(hot.reduce((a, x) => a + num(x.value), 0), { compact: true })}</span>} />
        <KpiCard title="เลยวันคาดปิด" value={overdue.length} suffix="ใบ" badge={overdue.length ? <StatusPill tone="warn">ต้องอัปเดต</StatusPill> : undefined} />
      </KpiGrid>

      <FilterBar
        searchPlaceholder="ค้นหาเลขที่, ลูกค้า, ชื่องาน…"
        filters={[
          { name: "status", label: "สถานะ", defaultValue: openId ? "ALL" : "OPEN", options: [{ value: "ALL", label: "ทุกสถานะ" }, ...Object.entries(QUOTE_STATUS).map(([v, s]) => ({ value: v, label: s.label }))] },
          { name: "company", label: "บริษัท", options: companyCodes.map((c) => ({ value: c.code, label: c.name })) },
        ]}
      />

      {quotes.length === 0 ? (
        <EmptyState title="ไม่พบใบเสนอราคา" />
      ) : (
        <>
          <CardList>
            {rows.map((x) => (
              <ListCard
                key={x.id}
                title={x.title}
                sub={x.customer.name}
                className={x.id === openId ? "border-primary" : undefined}
                pills={
                  <>
                    <StatusPill tone={QUOTE_STATUS[x.status].tone}>{QUOTE_STATUS[x.status].label}</StatusPill>
                    {x.late && <StatusPill tone="warn">เลยวันคาดปิด</StatusPill>}
                    <span className="text-xs text-muted-foreground">{x.company.code} · {x.quoteNumber || "ไม่มีเลขที่"}</span>
                  </>
                }
                value={formatThb(num(x.value))}
                meta={
                  <>
                    <span className={x.late ? "font-medium text-warning" : ""}>คาดปิด {fmtDate(x.expectedClose)}</span>
                    <span>{x.owner?.initials ?? <span className="text-warning">ยังไม่ระบุ</span>}</span>
                  </>
                }
                actions={<QuoteRowActions status={x.status} opts={qopts} values={x.values} />}
              >
                {chance(x)}
                {x.note && <p className="line-clamp-2 text-xs text-muted-foreground">{x.note}</p>}
              </ListCard>
            ))}
          </CardList>
          <DataTable>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">รายการ</TableHead>
                  <TableHead>ลูกค้า</TableHead>
                  <TableHead className="text-right">มูลค่า</TableHead>
                  <TableHead className="w-36">% โอกาส</TableHead>
                  <TableHead>คาดว่าจะปิด</TableHead>
                  <TableHead>สถานะการติดตาม</TableHead>
                  <TableHead>ผู้รับผิดชอบ</TableHead>
                  <TableHead className="pr-4" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((x) => {
                  return (
                    <TableRow key={x.id} className={x.id === openId ? "bg-accent/60" : undefined}>
                      <TableCell className="max-w-[260px] pl-4 xl:w-full xl:max-w-0">
                        <div className="truncate font-medium">{x.title}</div>
                        <div className="truncate text-xs text-muted-foreground">
                          {x.company.code} · {x.quoteNumber || "ไม่มีเลขที่"}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[160px] truncate">{x.customer.name}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatThb(num(x.value))}</TableCell>
                      <TableCell>
                        {chance(x)}
                      </TableCell>
                      <TableCell className={x.late ? "font-medium text-warning" : ""}>{fmtDate(x.expectedClose)}</TableCell>
                      <TableCell className="max-w-[280px] whitespace-normal xl:min-w-[180px]">
                        <div className="flex flex-col gap-1">
                          <StatusPill tone={QUOTE_STATUS[x.status].tone} className="w-fit">
                            {QUOTE_STATUS[x.status].label}
                          </StatusPill>
                          <span className="line-clamp-2 text-xs text-muted-foreground">{x.note}</span>
                        </div>
                      </TableCell>
                      <TableCell>{x.owner?.initials ?? <span className="text-warning">ยังไม่ระบุ</span>}</TableCell>
                      <TableCell className="pr-4">
                        <QuoteRowActions status={x.status} opts={qopts} values={x.values} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </DataTable>
        </>
      )}

      {owners.length > 0 && (
        <Panel title="สรุปใบเสนอราคาที่ติดตาม" description="Sales Performance (Quotation) — จำนวน / มูลค่า แยกผู้รับผิดชอบ × บริษัท" icon={Users} className="mt-4">
          <div className="-mx-5 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">ผู้รับผิดชอบ</TableHead>
                  {companyCodes.map((c) => (
                    <TableHead key={c.code} className="text-right">
                      {c.name}
                    </TableHead>
                  ))}
                  <TableHead className="pr-5 text-right">รวม</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {owners.map((o) => {
                  const row = allOpen.filter((x) => (x.owner?.initials ?? "—") === o);
                  return (
                    <TableRow key={o}>
                      <TableCell className="pl-5 font-medium">{o}</TableCell>
                      {companyCodes.map((c) => {
                        const xs = cell(o, c.code);
                        return (
                          <TableCell key={c.code} className="text-right tabular-nums">
                            {xs.length ? (
                              <>
                                {formatThb(xs.reduce((a, x) => a + num(x.value), 0), { compact: true })}
                                <span className="ml-1 text-xs text-muted-foreground">({xs.length})</span>
                              </>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        );
                      })}
                      <TableCell className="pr-5 text-right font-medium tabular-nums">
                        {formatThb(row.reduce((a, x) => a + num(x.value), 0), { compact: true })}
                        <span className="ml-1 text-xs text-muted-foreground">({row.length})</span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </Panel>
      )}
    </>
  );
}
