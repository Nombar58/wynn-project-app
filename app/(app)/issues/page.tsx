import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { IssueDialog, IssueRowActions } from "@/components/issues/issue-editor";
import { FilterBar } from "@/components/shell/filter-bar";
import { EmptyState, PageHeader, StatusPill } from "@/components/shell/ui";
import { ViewAsSelect } from "@/components/shell/view-as-select";
import { prisma } from "@/lib/db";
import { ChevronDown } from "lucide-react";
import { fmtDate, toInputDate } from "@/lib/format";
import { startOfTodayUtc } from "@/lib/notifications";
import { issueWhere } from "@/lib/scope-core";
import { pageScope, sp, type SearchParams } from "@/lib/page-scope";
import { jobFormOptions } from "../jobs/form-options";

export const metadata: Metadata = { title: "ปัญหา & Action" };

export default async function IssuesPage({ searchParams }: { searchParams: SearchParams }) {
  const { subject, mgmt, engineers, params } = await pageScope(searchParams);
  const today = startOfTodayUtc();
  const show = sp(params.show) || "open";
  const q = sp(params.q);

  // Sale Eng. see their own items plus company-wide (ALL, unowned) items from the meeting
  const where: Prisma.IssueWhereInput = issueWhere(subject);
  const and: Prisma.IssueWhereInput[] = [];
  if (show === "open") and.push({ resolved: false });
  if (show === "done") and.push({ resolved: true });
  if (q) and.push({ OR: [{ topic: { contains: q } }, { problem: { contains: q } }, { solution: { contains: q } }] });

  const [issues, opts] = await Promise.all([
    prisma.issue.findMany({
      where: { ...where, AND: and },
      include: { company: true, customer: true, owner: { select: { initials: true } } },
      orderBy: [{ resolved: "asc" }, { dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
    }),
    jobFormOptions(),
  ]);
  const iopts = { ...opts, canAssign: mgmt };

  return (
    <>
      <PageHeader
        title="ปัญหา อุปสรรค & Action Plan"
        description="Key Issues & Approved Solutions จากการประชุม"
        actions={
          <>
            {mgmt && <ViewAsSelect engineers={engineers} value={subject} />}
            <IssueDialog opts={iopts} />
          </>
        }
      />
      <FilterBar
        searchPlaceholder="ค้นหาหัวข้อ, รายละเอียด…"
        filters={[{ name: "show", label: "แสดง", defaultValue: "open", options: [{ value: "open", label: "ยังไม่เสร็จ" }, { value: "done", label: "เสร็จแล้ว" }, { value: "all", label: "ทั้งหมด" }] }]}
      />
      {issues.length === 0 ? (
        <EmptyState title="ไม่มีรายการ" />
      ) : (
        <ul className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
          {issues.map((i) => {
            const late = !i.resolved && i.dueDate && i.dueDate < today;
            const days = i.dueDate ? Math.round((today.getTime() - i.dueDate.getTime()) / 86_400_000) : 0;
            const editable = mgmt || i.ownerId === subject;
            return (
              <li key={i.id} className={`min-w-0 rounded-2xl border bg-card p-4 ${i.resolved ? "opacity-70" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                      <StatusPill tone="neutral">{i.company?.name ?? "ALL"}</StatusPill>
                      {i.customer && <span className="text-xs text-muted-foreground">{i.customer.name}</span>}
                      {i.resolved ? <StatusPill tone="good">เสร็จแล้ว</StatusPill> : late ? <StatusPill tone="bad">เลยกำหนด {days} วัน</StatusPill> : null}
                    </div>
                  </div>
                  {editable && (
                    <IssueRowActions
                      opts={iopts}
                      values={{
                        id: i.id,
                        companyId: i.companyId ?? "none",
                        customerName: i.customer?.name ?? "",
                        ownerId: i.ownerId ?? "none",
                        topic: i.topic,
                        problem: i.problem,
                        solution: i.solution,
                        dueDate: toInputDate(i.dueDate),
                        statusText: i.statusText,
                        resolved: i.resolved,
                      }}
                    />
                  )}
                </div>
                <h3 className="mt-1 text-sm font-semibold break-words">{i.topic}</h3>
                {(i.problem || i.solution || i.statusText) && (
                  <details className="group mt-1">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded text-sm text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-8 [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0 flex-1 truncate group-open:invisible">{i.statusText || i.solution || i.problem}</span>
                      <span className="shrink-0 text-xs text-primary group-open:hidden">อ่านต่อ</span>
                      <span className="hidden shrink-0 text-xs text-primary group-open:inline">ย่อ</span>
                      <ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
                    </summary>
                    <dl className="grid gap-2 text-sm">
                      {i.problem && (
                        <div>
                          <dt className="text-xs text-muted-foreground">ปัญหา</dt>
                          <dd>{i.problem}</dd>
                        </div>
                      )}
                      {i.solution && (
                        <div>
                          <dt className="text-xs text-muted-foreground">แนวทางแก้ไข</dt>
                          <dd>{i.solution}</dd>
                        </div>
                      )}
                      {i.statusText && (
                        <div>
                          <dt className="text-xs text-muted-foreground">สถานะ</dt>
                          <dd className="whitespace-pre-wrap">{i.statusText}</dd>
                        </div>
                      )}
                    </dl>
                  </details>
                )}
                <div className="mt-2 flex gap-4 border-t pt-2 text-xs text-muted-foreground">
                  <span>ผู้รับผิดชอบ: {i.owner?.initials ?? "—"}</span>
                  <span className={late ? "font-medium text-danger" : ""}>กำหนดเสร็จ: {fmtDate(i.dueDate)}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
