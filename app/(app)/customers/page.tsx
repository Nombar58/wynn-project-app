import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowUp, Building2, PieChart, Sparkles, Trophy, Users } from "lucide-react";
import { HBarChart } from "@/components/charts/charts";
import { CustomerDialog } from "@/components/customers/customer-editor";
import { FilterBar } from "@/components/shell/filter-bar";
import { CardList, DataTable, LinkTabs, ListCard, SortHead } from "@/components/shell/list";
import { EmptyState, KpiCard, KpiGrid, PageHeader, Panel, ProgressBar, StatusPill } from "@/components/shell/ui";
import { ViewAsSelect } from "@/components/shell/view-as-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { isNewIn, topShare } from "@/lib/domain/customers";
import { nextSort, parseSort } from "@/lib/domain/sort";
import { formatPct, formatThb } from "@/lib/domain/money";
import { fmtDate } from "@/lib/format";
import { startOfTodayUtc } from "@/lib/notifications";
import { pageScope, sp, type SearchParams } from "@/lib/page-scope";
import { getCustomerRows, industryOptions, jobYears, type CustomerRow } from "@/lib/queries/customers";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "ลูกค้า" };

const SORTS = {
  name: { label: "ชื่อลูกค้า", by: () => 0 },
  year: { label: "ยอดปีที่เลือก", by: (r: CustomerRow) => r.stat?.yearValue ?? 0 },
  total: { label: "ยอดรวมทั้งหมด", by: (r: CustomerRow) => r.stat?.total ?? 0 },
  last: { label: "PO ล่าสุด", by: (r: CustomerRow) => r.stat?.lastPo?.getTime() ?? 0 },
  jobs: { label: "จำนวนงาน", by: (r: CustomerRow) => r.stat?.jobs ?? 0 },
} as const;
type SortKey = keyof typeof SORTS;
const FIRST = { name: "asc", year: "desc", total: "desc", last: "desc", jobs: "desc" } as const;

function yoy(cur: number, prev: number) {
  if (prev <= 0) return null;
  return (cur - prev) / prev;
}

export default async function CustomersPage({ searchParams }: { searchParams: SearchParams }) {
  const { subject, mgmt, engineers, params } = await pageScope(searchParams);
  const today = startOfTodayUtc();
  const years = await jobYears();
  const year = years.includes(Number(sp(params.year))) ? Number(sp(params.year)) : today.getUTCFullYear();
  const q = sp(params.q).trim().toLowerCase();
  const sort = parseSort<SortKey>(sp(params.sort), FIRST, { col: "year", dir: "desc" });
  const tab = sp(params.tab) === "analysis" ? "analysis" : "list";

  const [rows, industries] = await Promise.all([getCustomerRows(subject, year), industryOptions()]);

  // ---- analytics (whole scope, ignores search) ----
  const withStat = rows.filter((r) => r.stat);
  const active = withStat.filter((r) => r.stat!.yearValue > 0);
  const yearSales = active.reduce((a, r) => a + r.stat!.yearValue, 0);
  const newOnes = withStat.filter((r) => isNewIn(r.stat!, year));
  const share5 = topShare(withStat.map((r) => r.stat!), 5);
  const top10 = [...active].sort((a, b) => b.stat!.yearValue - a.stat!.yearValue).slice(0, 10);
  const byIndustry = new Map<string, { value: number; count: number }>();
  for (const r of active) {
    const k = r.industry || "ยังไม่ระบุ";
    const v = byIndustry.get(k) ?? { value: 0, count: 0 };
    v.value += r.stat!.yearValue;
    v.count++;
    byIndustry.set(k, v);
  }
  const industryList = [...byIndustry.entries()].sort((a, b) => b[1].value - a[1].value);
  const declining = withStat
    .filter((r) => r.stat!.prevYearValue > 0 && r.stat!.yearValue < r.stat!.prevYearValue)
    .sort((a, b) => b.stat!.prevYearValue - b.stat!.yearValue - (a.stat!.prevYearValue - a.stat!.yearValue))
    .slice(0, 6);

  // ---- table ----
  const list = rows
    .filter((r) => !q || r.name.toLowerCase().includes(q) || (r.industry ?? "").toLowerCase().includes(q) || (r.contactName ?? "").toLowerCase().includes(q))
    .sort((a, b) => {
      const flip = sort.dir === "asc" ? 1 : -1;
      const name = a.name.localeCompare(b.name, "th");
      return sort.col === "name" ? name * flip : (SORTS[sort.col].by(a) - SORTS[sort.col].by(b)) * flip || name;
    });

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    if (mgmt && subject) p.set("as", subject);
    if (sp(params.q)) p.set("q", sp(params.q));
    for (const k of ["year", "sort", "tab"]) if (sp(params[k])) p.set(k, sp(params[k]));
    for (const [k, v] of Object.entries(over)) if (v) p.set(k, v); else p.delete(k);
    return `/customers${p.size ? `?${p}` : ""}`;
  };
  const head = (col: SortKey, label: string, className?: string) => (
    <SortHead label={label} href={link({ sort: nextSort(sort, col, FIRST) })} dir={sort.col === col ? sort.dir : undefined} className={className} />
  );
  const growth = (g: number) => (
    <span className={cn("inline-flex items-center gap-0.5", g >= 0 ? "text-success" : "text-danger")}>
      {g >= 0 ? <ArrowUp className="size-3" aria-hidden /> : <ArrowDown className="size-3" aria-hidden />}
      {formatPct(Math.abs(g))}
    </span>
  );
  const asQ = mgmt && subject ? `&as=${subject}` : "";

  return (
    <>
      <PageHeader
        title="ลูกค้า"
        description={`${rows.length} ราย · ยอดขายปี ${year}${subject ? " · เฉพาะงานที่รับผิดชอบ" : ""}`}
        actions={
          <>
            {mgmt && <ViewAsSelect engineers={engineers} value={subject} />}
            <CustomerDialog industries={industries} />
          </>
        }
      />

      <LinkTabs
        label="มุมมองลูกค้า"
        tabs={[
          { href: link({ tab: "" }), label: "รายชื่อ", count: rows.length, active: tab === "list" },
          { href: link({ tab: "analysis" }), label: "วิเคราะห์", active: tab === "analysis" },
        ]}
      />

      <nav className="mb-4 flex flex-wrap items-center gap-1" aria-label="เลือกปี">
        <span className="mr-1 text-sm text-muted-foreground">ปี</span>
        {(years.length ? years : [year]).map((y) => (
          <Link
            key={y}
            href={link({ year: String(y) })}
            aria-current={y === year ? "page" : undefined}
            className={cn("inline-flex min-h-11 items-center rounded-md px-3 text-sm tabular-nums sm:min-h-8", y === year ? "bg-accent font-medium" : "hover:bg-accent")}
          >
            {y}
          </Link>
        ))}
      </nav>

      {tab === "analysis" && (<>
        <KpiGrid>
          <KpiCard title="ลูกค้าที่มียอดขาย" subtitle={`ปี ${year} · จากทั้งหมด ${withStat.length} รายที่เคยมีงาน`} icon={Users} value={active.length} suffix="ราย" />
          <KpiCard
            title="ลูกค้าใหม่"
            subtitle={`PO แรกในปี ${year}`}
            icon={Sparkles}
            value={newOnes.length}
            suffix="ราย"
            footer={newOnes.length > 0 && <span className="truncate">{newOnes.slice(0, 3).map((r) => r.name).join(", ")}{newOnes.length > 3 ? " …" : ""}</span>}
          />
          <KpiCard title="ยอดเฉลี่ยต่อลูกค้า" subtitle={`ยอดขายปี ${year} ÷ ลูกค้าที่มียอด`} icon={Building2} value={formatThb(active.length ? yearSales / active.length : 0, { compact: true })} />
          <KpiCard
            title="สัดส่วน Top 5"
            subtitle="ยอดขายจากลูกค้า 5 อันดับแรก"
            icon={PieChart}
            value={share5 == null ? "—" : formatPct(share5)}
            badge={share5 != null && active.length > 5 && share5 >= 0.6 ? <StatusPill tone="warn">พึ่งพาลูกค้าน้อยราย</StatusPill> : undefined}
            chart={share5 != null && <ProgressBar value={share5 * 100} tone={active.length > 5 && share5 >= 0.6 ? "warn" : "info"} />}
          />
        </KpiGrid>

        <div className="mt-4 grid gap-4 xl:grid-cols-5">
          <Panel title={`Top 10 ลูกค้า ปี ${year}`} description="ตามมูลค่า PO (ก่อน VAT)" icon={Trophy} className="xl:col-span-3">
            {top10.length ? (
            <HBarChart data={top10.map((r) => ({ name: r.name, value: r.stat!.yearValue }))} height={Math.max(160, top10.length * 32)} labelWidth={150} />
          ) : (
            <EmptyState title={`ยังไม่มียอดขายปี ${year}`} />
          )}
          </Panel>
          <div className="grid gap-4 xl:col-span-2">
            <Panel title="ตามประเภทธุรกิจ" description={industries.length ? `ปี ${year}` : "กรอก “ประเภทธุรกิจ” ในข้อมูลลูกค้าเพื่อจัดกลุ่ม"} icon={PieChart}>
              {industryList.length ? (
              <ul className="space-y-3">
                {industryList.slice(0, 6).map(([k, v]) => (
                  <li key={k}>
                    <div className="mb-1 flex justify-between gap-2 text-sm">
                      <span className={cn("truncate", k === "ยังไม่ระบุ" && "text-muted-foreground")}>
                        {k} <span className="text-xs text-muted-foreground">· {v.count} ราย</span>
                      </span>
                      <span className="tabular-nums">{formatThb(v.value, { compact: true })}</span>
                    </div>
                    <ProgressBar value={yearSales ? (v.value / yearSales) * 100 : 0} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="ไม่มีข้อมูล" />
            )}
            </Panel>
            <Panel title="ยอดลดลงจากปีก่อน" description={`เทียบ ${year - 1} → ${year} · ควรติดตาม`} icon={ArrowDown}>
              {declining.length ? (
              <ul className="divide-y text-sm">
                {declining.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                    <Link href={`/customers/${r.id}${asQ ? `?${asQ.slice(1)}` : ""}`} className="truncate hover:underline">
                      {r.name}
                    </Link>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                      {formatThb(r.stat!.prevYearValue, { compact: true })} → <span className="font-medium text-danger">{formatThb(r.stat!.yearValue, { compact: true })}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">ไม่มีลูกค้าที่ยอดลดลง</p>
            )}
            </Panel>
          </div>
        </div>

      </>)}

      {tab === "list" && (<>
        <FilterBar
          searchPlaceholder="ค้นหาชื่อ ประเภทธุรกิจ ผู้ติดต่อ…"
          keep={["year"]}
          filters={[{ name: "sort", label: "เรียงตาม", sheetOnly: true, defaultValue: "year.desc", options: (Object.keys(SORTS) as SortKey[]).map((k) => ({ value: `${k}.${FIRST[k]}`, label: SORTS[k].label })) }]}
        />
        {list.length === 0 ? (
        <EmptyState title="ไม่พบลูกค้า" hint="ลองเปลี่ยนคำค้นหา หรือเพิ่มลูกค้าใหม่" />
      ) : (
        <>
          <CardList>
            {list.map((r) => {
              const s = r.stat;
              const g = s ? yoy(s.yearValue, s.prevYearValue) : null;
              return (
                <ListCard
                  key={r.id}
                  title={r.name}
                  href={`/customers/${r.id}${asQ ? `?${asQ.slice(1)}` : ""}`}
                  sub={[r.industry, r.contactName, r.phone].filter(Boolean).join(" · ") || "ยังไม่มีข้อมูลติดต่อ"}
                  value={
                    <>
                      {s?.yearValue ? formatThb(s.yearValue, { compact: true }) : "—"}
                      {g != null && <div className="text-xs font-normal">{growth(g)}</div>}
                    </>
                  }
                  meta={
                    <>
                      <span>{s?.jobs ?? 0} งาน{s && s.openJobs > 0 && ` (${s.openJobs} เปิด)`}</span>
                      <span>รวม {formatThb(s?.total ?? 0, { compact: true })}</span>
                      <span>PO ล่าสุด {fmtDate(s?.lastPo ?? null)}</span>
                    </>
                  }
                />
              );
            })}
          </CardList>
          <DataTable>
            <Table>
              <TableHeader>
                <TableRow>
                  {head("name", "ลูกค้า", "pl-4")}
                  {head("jobs", "งาน", "text-right")}
                  {head("year", `ยอดปี ${year}`, "text-right")}
                  <TableHead className="text-right">เทียบปีก่อน</TableHead>
                  {head("total", "ยอดรวมทั้งหมด", "text-right")}
                  <TableHead className="text-right">Margin</TableHead>
                  <TableHead className="text-right">ใบเสนอราคาเปิด</TableHead>
                  {head("last", "PO ล่าสุด", "pr-4")}
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((r) => {
                  const s = r.stat;
                  const g = s ? yoy(s.yearValue, s.prevYearValue) : null;
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="max-w-[300px] pl-4 xl:w-full xl:max-w-0">
                        <Link href={`/customers/${r.id}${asQ ? `?${asQ.slice(1)}` : ""}`} className="block truncate font-medium hover:underline">
                          {r.name}
                        </Link>
                        <div className="truncate text-xs text-muted-foreground">
                          {[r.industry, r.contactName, r.phone].filter(Boolean).join(" · ") || "ยังไม่มีข้อมูลติดต่อ"}
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {s?.jobs ?? 0}
                        {s && s.openJobs > 0 && <span className="text-xs text-muted-foreground"> ({s.openJobs} เปิด)</span>}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{s?.yearValue ? formatThb(s.yearValue) : <span className="text-muted-foreground">—</span>}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {g == null ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        growth(g)
                      )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{s ? formatThb(s.total) : "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{s?.marginPct == null ? <span className="text-muted-foreground">—</span> : formatPct(s.marginPct)}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.openQuotes ? `${formatThb(r.openQuoteValue, { compact: true })} (${r.openQuotes})` : <span className="text-muted-foreground">—</span>}</TableCell>
                      <TableCell className="pr-4 whitespace-nowrap">{fmtDate(s?.lastPo ?? null)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </DataTable>
        </>
      )}
      </>)}
    </>
  );
}
