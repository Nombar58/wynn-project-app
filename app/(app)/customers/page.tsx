import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowUp, Building2, PieChart, Sparkles, Trophy, Users } from "lucide-react";
import { HBarChart } from "@/components/charts/charts";
import { CustomerDialog } from "@/components/customers/customer-editor";
import { EmptyState, KpiCard, PageHeader, Panel, ProgressBar, StatusPill } from "@/components/shell/ui";
import { ViewAsSelect } from "@/components/shell/view-as-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { isNewIn, topShare } from "@/lib/domain/customers";
import { formatPct, formatThb } from "@/lib/domain/money";
import { fmtDate } from "@/lib/format";
import { startOfTodayUtc } from "@/lib/notifications";
import { pageScope, sp, type SearchParams } from "@/lib/page-scope";
import { getCustomerRows, industryOptions, jobYears, type CustomerRow } from "@/lib/queries/customers";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "ลูกค้า" };

const SORTS = {
  year: { label: "ยอดปีที่เลือก", by: (r: CustomerRow) => r.stat?.yearValue ?? 0 },
  total: { label: "ยอดรวมทั้งหมด", by: (r: CustomerRow) => r.stat?.total ?? 0 },
  last: { label: "PO ล่าสุด", by: (r: CustomerRow) => r.stat?.lastPo?.getTime() ?? 0 },
  jobs: { label: "จำนวนงาน", by: (r: CustomerRow) => r.stat?.jobs ?? 0 },
} as const;
type SortKey = keyof typeof SORTS;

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
  const sort: SortKey = sp(params.sort) in SORTS ? (sp(params.sort) as SortKey) : "year";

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
    .sort((a, b) => SORTS[sort].by(b) - SORTS[sort].by(a) || a.name.localeCompare(b.name, "th"));

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    if (mgmt && subject) p.set("as", subject);
    if (sp(params.q)) p.set("q", sp(params.q));
    p.set("year", String(year));
    p.set("sort", sort);
    for (const [k, v] of Object.entries(over)) p.set(k, v);
    return `/customers?${p}`;
  };
  const asQ = mgmt && subject ? `&as=${subject}` : "";

  return (
    <>
      <PageHeader
        title="ลูกค้า"
        description={`${rows.length} ราย · วิเคราะห์ยอดขายปี ${year}${subject ? " · เฉพาะงานที่รับผิดชอบ" : ""}`}
        actions={
          <>
            {mgmt && <ViewAsSelect engineers={engineers} value={subject} />}
            <CustomerDialog industries={industries} />
          </>
        }
      />

      <nav className="mb-4 flex flex-wrap gap-1" aria-label="เลือกปี">
        {(years.length ? years : [year]).map((y) => (
          <Link
            key={y}
            href={link({ year: String(y) })}
            aria-current={y === year ? "page" : undefined}
            className={cn("rounded-md px-3 py-1.5 text-sm tabular-nums", y === year ? "bg-primary text-primary-foreground" : "hover:bg-accent")}
          >
            {y}
          </Link>
        ))}
      </nav>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
      </div>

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

      <div className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-2">
        <form action="/customers" className="flex items-center gap-2">
          {mgmt && subject && <input type="hidden" name="as" value={subject} />}
          <input type="hidden" name="year" value={year} />
          <input type="hidden" name="sort" value={sort} />
          <label htmlFor="cq" className="sr-only">ค้นหาลูกค้า</label>
          <input
            id="cq"
            name="q"
            defaultValue={sp(params.q)}
            placeholder="ค้นหาชื่อ ประเภทธุรกิจ ผู้ติดต่อ…"
            className="h-9 w-64 max-w-full rounded-md border bg-background px-3 text-sm"
          />
        </form>
        <div className="flex flex-wrap items-center gap-1 text-sm">
          <span className="text-muted-foreground">เรียงตาม</span>
          {(Object.keys(SORTS) as SortKey[]).map((k) => (
            <Link key={k} href={link({ sort: k })} className={cn("rounded-md px-2.5 py-1", k === sort ? "bg-accent font-medium" : "text-muted-foreground hover:bg-accent")}>
              {SORTS[k].label}
            </Link>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState title="ไม่พบลูกค้า" hint="ลองเปลี่ยนคำค้นหา หรือเพิ่มลูกค้าใหม่" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">ลูกค้า</TableHead>
                <TableHead className="text-right">งาน</TableHead>
                <TableHead className="text-right">ยอดปี {year}</TableHead>
                <TableHead className="text-right">เทียบปีก่อน</TableHead>
                <TableHead className="text-right">ยอดรวมทั้งหมด</TableHead>
                <TableHead className="text-right">Margin</TableHead>
                <TableHead className="text-right">ใบเสนอราคาเปิด</TableHead>
                <TableHead className="pr-4">PO ล่าสุด</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((r) => {
                const s = r.stat;
                const g = s ? yoy(s.yearValue, s.prevYearValue) : null;
                return (
                  <TableRow key={r.id}>
                    <TableCell className="max-w-[300px] pl-4">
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
                        <span className={cn("inline-flex items-center gap-0.5", g >= 0 ? "text-success" : "text-danger")}>
                          {g >= 0 ? <ArrowUp className="size-3" aria-hidden /> : <ArrowDown className="size-3" aria-hidden />}
                          {formatPct(Math.abs(g))}
                        </span>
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
        </div>
      )}
    </>
  );
}
