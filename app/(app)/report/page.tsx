import type { Metadata } from "next";
import type { Job } from "@prisma/client";
import { PrintButton, MonthPicker } from "@/components/report/report-controls";
import { ReportSection as Section } from "@/components/report/report-section";
import { StatusPill } from "@/components/shell/ui";
import { prisma } from "@/lib/db";
import { achievementStatus, prorated } from "@/lib/domain/metrics";
import { formatPct, formatThb, num } from "@/lib/domain/money";
import { ACHIEVEMENT_TONE, fmtDate, fmtMonth } from "@/lib/format";
import { startOfTodayUtc } from "@/lib/notifications";
import { pageScope, sp, type SearchParams } from "@/lib/page-scope";
import { ownerWhere } from "@/lib/scope-core";

export const metadata: Metadata = { title: "รายงานประชุม" };

type JobRow = Job & { company: { name: string }; customer: { name: string }; owner: { initials: string } | null };

const th = "border-b bg-muted/60 px-2 py-1.5 text-left text-xs font-medium";
const td = "border-b px-2 py-1.5 align-top text-xs";

function OrderTable({ rows }: { rows: JobRow[] }) {
  const total = rows.reduce((a, j) => a + num(j.value), 0);
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full min-w-[820px] border-collapse">
        <thead>
          <tr>
            {["บริษัท", "เลขที่เอกสาร", "รายการงาน", "ลูกค้า", "มูลค่า (บาท)", "วันที่รับ PO", "สถานะ", "กำหนด", "ผู้รับผิดชอบ"].map((h) => (
              <th key={h} className={th}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((j) => (
            <tr key={j.id}>
              <td className={td}>{j.company.name}</td>
              <td className={td}>{j.poNumber}</td>
              <td className={td}>{j.title}{j.urgent && <span className="ml-1 text-danger">** Urgent</span>}</td>
              <td className={td}>{j.customer.name}</td>
              <td className={`${td} text-right tabular-nums`}>{formatThb(num(j.value), { decimals: true })}</td>
              <td className={td}>{fmtDate(j.poDate)}</td>
              <td className={`${td} max-w-[260px]`}>{j.statusNote}</td>
              <td className={td}>{fmtDate(j.dueDate)}</td>
              <td className={td}>{j.owner?.initials ?? "—"}</td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={9} className={`${td} text-center text-muted-foreground`}>ไม่มีรายการ</td>
            </tr>
          )}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={4} className={`${td} text-right font-semibold`}>Total</td>
            <td className={`${td} text-right font-semibold tabular-nums`}>{formatThb(total, { decimals: true })}</td>
            <td colSpan={4} className={td} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export default async function ReportPage({ searchParams }: { searchParams: SearchParams }) {
  const { subject, subjectUser, params } = await pageScope(searchParams);
  const today = startOfTodayUtc();
  const defMonth = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, "0")}`;
  const month = /^\d{4}-\d{2}$/.test(sp(params.month)) ? sp(params.month) : defMonth;
  const [y, m] = month.split("-").map(Number);
  const mStart = new Date(Date.UTC(y, m - 1, 1));
  const mEnd = new Date(Date.UTC(y, m, 1));
  const asOf = new Date(Math.min(mEnd.getTime() - 86_400_000, today.getTime()));
  const own = ownerWhere(subject);
  const inc = { company: { select: { name: true } }, customer: { select: { name: true } }, owner: { select: { initials: true } } } as const;

  const [companies, ytd, carried, monthOrders, quotes, progress, issues] = await Promise.all([
    prisma.company.findMany({ orderBy: { code: "asc" }, include: { targets: { where: { year: y, month: null } } } }),
    prisma.job.groupBy({ by: ["companyId"], where: { ...own, status: { not: "CANCELLED" }, poDate: { gte: new Date(Date.UTC(y, 0, 1)), lt: mEnd } }, _sum: { value: true } }),
    prisma.job.findMany({ where: { ...own, poDate: { lt: mStart }, status: { in: ["NEW", "IN_PROGRESS", "DELIVERED", "BILLED"] } }, include: inc, orderBy: { poDate: "asc" } }),
    prisma.job.findMany({ where: { ...own, poDate: { gte: mStart, lt: mEnd }, status: { not: "CANCELLED" } }, include: inc, orderBy: { poDate: "asc" } }),
    prisma.quotation.findMany({ where: { ...own, status: "OPEN" }, include: { ...inc }, orderBy: [{ company: { code: "asc" } }, { expectedClose: "asc" }] }),
    prisma.job.findMany({ where: { ...own, status: "IN_PROGRESS" }, include: inc, orderBy: { dueDate: "asc" } }),
    prisma.issue.findMany({ where: { resolved: false, ...(subject ? { OR: [{ ownerId: subject }, { ownerId: null, companyId: null }] } : {}) }, include: { company: true, customer: true, owner: { select: { initials: true } } }, orderBy: { createdAt: "asc" } }),
  ]);

  const perf = companies.map((c) => {
    const actual = num(ytd.find((r) => r.companyId === c.id)?._sum.value);
    const target = subject ? 0 : num(c.targets[0]?.amount);
    return { name: c.name, target, actual, gap: target - actual, pct: target ? actual / target : null, status: target ? achievementStatus(actual, prorated(target, asOf, y)) : null };
  });
  const tot = perf.reduce((a, p) => ({ target: a.target + p.target, actual: a.actual + p.actual }), { target: 0, actual: 0 });
  const qTotal = quotes.reduce((a, q) => a + num(q.value), 0);

  const brief = (rows: { value: unknown }[], unit = "งาน") => `${rows.length} ${unit} · ${formatThb(rows.reduce((a, r) => a + num(r.value as never), 0), { compact: true })}`;

  return (
    <div className="mx-auto max-w-[1100px]">
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2">
        <MonthPicker value={month} />
        <PrintButton />
      </div>
      <article className="rounded-2xl border bg-card p-4 md:p-6 print:border-0 print:p-0">
        <header className="mb-6 border-b pb-4 text-center">
          <h1 className="text-lg font-semibold">แบบบันทึกการประชุมติดตามยอดขายประจำเดือน (Sales Follow-up Minutes)</h1>
          <p className="text-sm text-muted-foreground">
            ประจำเดือน {fmtMonth(month)} · ข้อมูล ณ {fmtDate(asOf)}
            {subjectUser && ` · ผู้รับผิดชอบ ${subjectUser.initials}`}
          </p>
        </header>

        <Section n="1" title="สรุปภาพรวมยอดขายเปรียบเทียบเป้าหมาย (Sales Performance)" summary={`ทำได้ ${formatThb(tot.actual, { compact: true })}${tot.target ? ` จากเป้า ${formatThb(tot.target, { compact: true })} (${formatPct(tot.actual / tot.target)})` : ""}`}>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[640px] border-collapse">
              <thead>
                <tr>
                  {["บริษัท / กลุ่มธุรกิจ", "เป้าหมาย (บาท)", "ทำได้จริง (ก่อน VAT)", "ส่วนขาดตามเป้า", "% ความสำเร็จ", "สถานะ"].map((h) => (
                    <th key={h} className={th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {perf.map((p) => (
                  <tr key={p.name}>
                    <td className={td}>{p.name}</td>
                    <td className={`${td} text-right tabular-nums`}>{p.target ? formatThb(p.target, { decimals: true }) : "—"}</td>
                    <td className={`${td} text-right tabular-nums`}>{formatThb(p.actual, { decimals: true })}</td>
                    <td className={`${td} text-right tabular-nums`}>{p.target ? formatThb(p.gap, { decimals: true }) : "—"}</td>
                    <td className={`${td} text-right tabular-nums`}>{formatPct(p.pct, 2)}</td>
                    <td className={td}>{p.status ? <StatusPill tone={ACHIEVEMENT_TONE[p.status]}>{p.status}</StatusPill> : "—"}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-semibold">
                  <td className={td}>รวมทั้งหมด (Total)</td>
                  <td className={`${td} text-right tabular-nums`}>{tot.target ? formatThb(tot.target, { decimals: true }) : "—"}</td>
                  <td className={`${td} text-right tabular-nums`}>{formatThb(tot.actual, { decimals: true })}</td>
                  <td className={`${td} text-right tabular-nums`}>{tot.target ? formatThb(tot.target - tot.actual, { decimals: true }) : "—"}</td>
                  <td className={`${td} text-right tabular-nums`}>{tot.target ? formatPct(tot.actual / tot.target, 2) : "—"}</td>
                  <td className={td} />
                </tr>
              </tfoot>
            </table>
          </div>
        </Section>

        <Section n="2.1" title="รายการ Order คงค้างเดือนก่อนหน้า" summary={brief(carried)}>
          <OrderTable rows={carried} />
        </Section>
        <Section n="2.2" title={`รายงาน Order ประจำเดือน ${fmtMonth(month)}`} summary={brief(monthOrders)}>
          <OrderTable rows={monthOrders} />
        </Section>

        <Section n="3.1" title="รายงานใบเสนอราคา & งานใกล้ปิด Order" summary={brief(quotes, "ใบ")}>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[820px] border-collapse">
              <thead>
                <tr>
                  {["บริษัท", "เลขที่เอกสาร", "รายการงาน", "ลูกค้า", "มูลค่า (บาท)", "คาดว่าจะปิด", "% โอกาส", "สถานะการติดตาม", "ผู้รับผิดชอบ"].map((h) => (
                    <th key={h} className={th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {quotes.map((q) => (
                  <tr key={q.id}>
                    <td className={td}>{q.company.name}</td>
                    <td className={td}>{q.quoteNumber}</td>
                    <td className={td}>{q.title}</td>
                    <td className={td}>{q.customer.name}</td>
                    <td className={`${td} text-right tabular-nums`}>{formatThb(num(q.value), { decimals: true })}</td>
                    <td className={td}>{fmtDate(q.expectedClose)}</td>
                    <td className={`${td} text-right`}>{q.probability}%</td>
                    <td className={`${td} max-w-[260px]`}>{q.note}</td>
                    <td className={td}>{q.owner?.initials ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} className={`${td} text-right font-semibold`}>Total</td>
                  <td className={`${td} text-right font-semibold tabular-nums`}>{formatThb(qTotal, { decimals: true })}</td>
                  <td colSpan={4} className={td} />
                </tr>
              </tfoot>
            </table>
          </div>
        </Section>

        <Section n="4" title="รายงานความก้าวหน้ารายโครงการที่อยู่ระหว่างดำเนินการ (Ongoing Progress Tracker)" summary={brief(progress)}>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[720px] border-collapse">
              <thead>
                <tr>
                  {["บริษัท", "ชื่อโครงการ / รายการงาน", "ลูกค้า", "มูลค่า (บาท)", "% ก้าวหน้า", "สถานะหน้างานปัจจุบัน", "กำหนด", "ผู้รับผิดชอบ"].map((h) => (
                    <th key={h} className={th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {progress.map((j) => (
                  <tr key={j.id}>
                    <td className={td}>{j.company.name}</td>
                    <td className={td}>{j.title}</td>
                    <td className={td}>{j.customer.name}</td>
                    <td className={`${td} text-right tabular-nums`}>{formatThb(num(j.value), { decimals: true })}</td>
                    <td className={`${td} text-right`}>{j.progress}%</td>
                    <td className={`${td} max-w-[280px]`}>{j.statusNote}</td>
                    <td className={td}>{fmtDate(j.dueDate)}</td>
                    <td className={td}>{j.owner?.initials ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3} className={`${td} text-right font-semibold`}>Total</td>
                  <td className={`${td} text-right font-semibold tabular-nums`}>{formatThb(progress.reduce((a, j) => a + num(j.value), 0), { decimals: true })}</td>
                  <td colSpan={4} className={td} />
                </tr>
              </tfoot>
            </table>
          </div>
        </Section>

        <Section n="5" title="สรุปปัญหา อุปสรรคสำคัญ และแนวทางแก้ไขปัญหา (Key Issues & Approved Solutions)" summary={`${issues.length} เรื่องที่ยังไม่ปิด`}>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[820px] border-collapse">
              <thead>
                <tr>
                  {["บริษัท", "ด้าน / หัวข้อปัญหา", "รายละเอียดปัญหา", "แนวทางแก้ไขที่มติประชุมเห็นชอบ", "ลูกค้า", "ผู้รับผิดชอบ", "กำหนดเสร็จ", "สถานะ"].map((h) => (
                    <th key={h} className={th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {issues.map((i) => (
                  <tr key={i.id}>
                    <td className={td}>{i.company?.name ?? "ALL"}</td>
                    <td className={td}>{i.topic}</td>
                    <td className={td}>{i.problem}</td>
                    <td className={td}>{i.solution}</td>
                    <td className={td}>{i.customer?.name ?? ""}</td>
                    <td className={td}>{i.owner?.initials ?? ""}</td>
                    <td className={td}>{fmtDate(i.dueDate)}</td>
                    <td className={`${td} whitespace-pre-wrap`}>{i.statusText}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <footer className="mt-10 grid grid-cols-2 gap-8 text-center text-xs text-muted-foreground">
          <div>
            ลงชื่อผู้บันทึกรายงาน ...........................................
            <br />
            (เจ้าหน้าที่วิเคราะห์ข้อมูลยอดขาย)
          </div>
          <div>
            ลงชื่อประธานรับรอง ...........................................
            <br />
            (ผู้จัดการฝ่ายขายและการตลาด)
          </div>
        </footer>
      </article>
    </div>
  );
}
