import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil } from "lucide-react";
import { Installments, JobMenu, Milestones, OwnerAssign, ProgressDialog } from "@/components/jobs/job-editors";
import { KpiGrid, Panel, ProgressBar, StatusPill } from "@/components/shell/ui";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getViewer } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { marginOf, settlement } from "@/lib/domain/metrics";
import { formatPct, formatThb, num } from "@/lib/domain/money";
import { getJobForViewer } from "@/lib/jobs/service";
import { JOB_STATUS, JOB_TYPE, JOB_TYPE_NONE, fmtDate, toInputDate } from "@/lib/format";
import { startOfTodayUtc } from "@/lib/notifications";
import { isManagement } from "@/lib/scope-core";

export const metadata: Metadata = { title: "รายละเอียดงาน" };
const DAY = 86_400_000;

export default async function JobDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const viewer = await getViewer();
  const job = await getJobForViewer(viewer, (await params).id);
  if (!job) notFound();
  const tab = (await searchParams).tab ?? "overview";
  const mgmt = isManagement(viewer);
  const engineers = mgmt ? await prisma.user.findMany({ where: { role: "SALE_ENGINEER", active: true }, orderBy: { initials: "asc" }, select: { id: true, initials: true, name: true } }) : [];
  const today = startOfTodayUtc();

  const value = num(job.value), vat = num(job.vat), cost = job.cost == null ? null : num(job.cost);
  const m = marginOf(value, cost);
  const inst = job.installments.map((i) => ({ ...i, amount: num(i.amount) }));
  const invoiced = inst.filter((i) => i.status !== "PLANNED").reduce((a, i) => a + i.amount, 0);
  const { received: paid, outstanding } = settlement(job.status, value + vat, inst);
  const scheduled = inst.reduce((a, i) => a + i.amount, 0);
  const open = job.status === "NEW" || job.status === "IN_PROGRESS";
  const late = open && job.dueDate && job.dueDate < today;
  const daysLeft = job.dueDate ? Math.round((job.dueDate.getTime() - today.getTime()) / DAY) : null;

  // Timeline bar: start → due, with today marker
  const start = job.startDate ?? job.poDate;
  const span = start && job.dueDate ? Math.max(1, job.dueDate.getTime() - start.getTime()) : null;
  const todayPos = span && start ? Math.max(0, Math.min(100, ((today.getTime() - start.getTime()) / span) * 100)) : null;

  return (
    <>
      <Link href="/jobs" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> งานทั้งหมด
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <StatusPill tone={late ? "bad" : JOB_STATUS[job.status].tone}>{late ? "ล่าช้า" : JOB_STATUS[job.status].label}</StatusPill>
            {job.urgent && <StatusPill tone="bad">ด่วน</StatusPill>}
            <span className="text-xs text-muted-foreground">
              {job.company.name} · {job.type ? JOB_TYPE[job.type] : `ประเภท${JOB_TYPE_NONE}`}
              {job.productGroup && `: ${job.productGroup.name}`} · PO {job.poNumber || "—"} · รับ PO {fmtDate(job.poDate)}
            </span>
          </div>
          <h1 className="text-xl font-semibold tracking-tight">{job.title}</h1>
          <Link href={`/customers/${job.customerId}`} className="text-sm text-muted-foreground hover:text-foreground hover:underline">{job.customer.name}</Link>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {mgmt ? (
            <OwnerAssign jobId={job.id} ownerId={job.ownerId} engineers={engineers} />
          ) : (
            <span className="text-sm text-muted-foreground">ผู้รับผิดชอบ: {job.owner?.initials}</span>
          )}
          <ProgressDialog jobId={job.id} values={{ status: job.status, progress: job.progress, statusNote: job.statusNote, dueDate: toInputDate(job.dueDate) }} />
          <Button asChild variant="outline" className="h-9">
            <Link href={`/jobs/${job.id}/edit`}>
              <Pencil className="size-4" aria-hidden /> แก้ไข
            </Link>
          </Button>
          <JobMenu id={job.id} />
        </div>
      </div>

      <KpiGrid className="mb-4">
        <Panel compact title="มูลค่างาน" description="ก่อน VAT">
          <div className="text-lg font-semibold break-words tabular-nums sm:text-2xl">{formatThb(value)}</div>
          <div className="mt-1 text-xs text-muted-foreground">{job.vatExempt ? "ไม่คิด VAT" : `VAT ${formatThb(vat)} · รวม ${formatThb(value + vat)}`}</div>
        </Panel>
        <Panel compact title="Margin" description={cost == null ? "ยังไม่ได้ระบุต้นทุน" : `ต้นทุน ${formatThb(cost)}`}>
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-lg font-semibold break-words tabular-nums sm:text-2xl">{m.margin == null ? "—" : formatThb(m.margin)}</span>
            {m.marginPct != null && <StatusPill tone={m.marginPct >= 0.2 ? "good" : m.marginPct >= 0.1 ? "warn" : "bad"}>{formatPct(m.marginPct)}</StatusPill>}
          </div>
          {cost == null && (
            <Link href={`/jobs/${job.id}/edit`} className="mt-1 inline-block text-xs text-primary hover:underline">
              + เพิ่มต้นทุน
            </Link>
          )}
        </Panel>
        <Panel compact title="ความคืบหน้า" description={job.dueDate ? `กำหนดส่ง ${fmtDate(job.dueDate)}` : "ยังไม่กำหนดวันส่ง"}>
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-lg font-semibold break-words tabular-nums sm:text-2xl">{job.progress}%</span>
            {daysLeft != null && open && <StatusPill tone={daysLeft < 0 ? "bad" : daysLeft <= 7 ? "warn" : "neutral"}>{daysLeft < 0 ? `เลย ${-daysLeft} วัน` : `อีก ${daysLeft} วัน`}</StatusPill>}
          </div>
          <div className="mt-2">
            <ProgressBar value={job.progress} tone={job.progress >= 100 ? "good" : "info"} />
          </div>
        </Panel>
        <Panel compact title="การรับเงิน" description={job.status === "PAID" && !inst.length ? "ไม่ได้บันทึกงวดวางบิล" : `วางบิลแล้ว ${formatThb(invoiced, { compact: true })}`}>
          <div className="text-lg font-semibold break-words tabular-nums sm:text-2xl">{formatThb(paid)}</div>
          <div className="mt-1 text-xs text-muted-foreground">ค้างรับ {formatThb(outstanding, { compact: true })} {job.vatExempt ? "(ไม่คิด VAT)" : "(รวม VAT)"}</div>
        </Panel>
      </KpiGrid>

      <Tabs defaultValue={tab}>
        <TabsList>
          <TabsTrigger value="overview">ภาพรวม</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="billing">วางบิล & Cash Flow</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="mt-4">
          <Panel title="สถานะหน้างานปัจจุบัน">
            <p className="text-sm whitespace-pre-wrap">{job.statusNote || <span className="text-muted-foreground">—</span>}</p>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted-foreground">วันเริ่มงาน</dt>
                <dd>{fmtDate(job.startDate)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">กำหนดส่งมอบ</dt>
                <dd className={late ? "font-medium text-danger" : ""}>{fmtDate(job.dueDate)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">ใบเสนอราคาต้นทาง</dt>
                <dd>{job.quotation ? job.quotation.quoteNumber || "มี" : "—"}</dd>
              </div>
            </dl>
          </Panel>
        </TabsContent>
        <TabsContent value="timeline" className="mt-4">
          <Panel>
            {span && start ? (
              <div className="mb-6">
                <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                  <span>เริ่ม {fmtDate(start)}</span>
                  <span>กำหนดส่ง {fmtDate(job.dueDate)}</span>
                </div>
                <div className="relative h-3 rounded-full bg-muted">
                  <div className={`absolute inset-y-0 left-0 rounded-full ${late ? "bg-danger" : "bg-primary"}`} style={{ width: `${job.progress}%` }} />
                  {todayPos != null && <div className="absolute -top-1 h-5 w-0.5 bg-foreground" style={{ left: `${todayPos}%` }} title="วันนี้" />}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">แถบสี = ความคืบหน้า {job.progress}% · เส้นดำ = วันนี้</div>
              </div>
            ) : (
              <p className="mb-6 text-sm text-muted-foreground">ระบุวันเริ่มและวันกำหนดส่งเพื่อแสดง Timeline</p>
            )}
            <Milestones
              jobId={job.id}
              editable
              items={job.milestones.map((x) => ({ id: x.id, name: x.name, plannedDate: toInputDate(x.plannedDate), actualDate: toInputDate(x.actualDate), done: x.done }))}
            />
          </Panel>
        </TabsContent>
        <TabsContent value="billing" className="mt-4">
          <Panel>
            <div className="mb-4 grid gap-3 text-sm sm:grid-cols-3">
              <div className="rounded-xl border p-3">
                <div className="text-xs text-muted-foreground">วางแผนเก็บเงินแล้ว</div>
                <div className="font-semibold tabular-nums">
                  {formatThb(scheduled)} <span className="text-xs font-normal text-muted-foreground">/ {formatThb(value + vat)}</span>
                </div>
              </div>
              <div className="rounded-xl border p-3">
                <div className="text-xs text-muted-foreground">วางบิลแล้ว</div>
                <div className="font-semibold tabular-nums">{formatThb(invoiced)}</div>
              </div>
              <div className="rounded-xl border p-3">
                <div className="text-xs text-muted-foreground">รับเงินแล้ว</div>
                <div className="font-semibold text-success tabular-nums">{formatThb(paid)}</div>
              </div>
            </div>
            <Installments
              jobId={job.id}
              editable
              remaining={Math.round((value + vat - scheduled) * 100) / 100}
              today={toInputDate(today)}
              items={inst.map((i) => ({ id: i.id, label: i.label, amount: i.amount, status: i.status, invoiceDate: toInputDate(i.invoiceDate), dueDate: toInputDate(i.dueDate), paidDate: toInputDate(i.paidDate) }))}
            />
          </Panel>
        </TabsContent>
      </Tabs>
    </>
  );
}
