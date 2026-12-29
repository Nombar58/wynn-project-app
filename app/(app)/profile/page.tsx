import type { Metadata } from "next";
import Link from "next/link";
import { ItemLine } from "@/components/calendar/item-line";
import { NotificationTypesForm, ProfileCard } from "@/components/profile/profile-form";
import { EmptyState, PageHeader, Panel, ProgressBar, StatusPill } from "@/components/shell/ui";
import { getViewer } from "@/lib/auth/session";
import { addDays } from "@/lib/calendar/range";
import { prisma } from "@/lib/db";
import { formatThb } from "@/lib/domain/money";
import { NOTIFICATION_LABEL, NOTIFICATION_TYPES } from "@/lib/domain/notify-labels";
import { JOB_STATUS, fmtDate } from "@/lib/format";
import { startOfTodayUtc } from "@/lib/notifications";
import { getCalendar } from "@/lib/queries/calendar";
import { getTeamWorkload, getWorkload } from "@/lib/queries/workload";
import { isManagement } from "@/lib/scope-core";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "โปรไฟล์" };

function Stat({ label, value, href, bad }: { label: string; value: number; href: string; bad?: boolean }) {
  return (
    <Link href={href} className="rounded-2xl border bg-card p-4 transition-colors hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
      <span className="block text-xs text-muted-foreground">{label}</span>
      <span className={cn("text-2xl font-semibold tabular-nums", bad && value > 0 && "text-danger")}>{value}</span>
    </Link>
  );
}

const more = "text-xs whitespace-nowrap text-primary hover:underline";

export default async function ProfilePage() {
  const viewer = await getViewer();
  const mgmt = isManagement(viewer);
  const today = startOfTodayUtc();
  const [u, work, team, week] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: viewer.id }, select: { name: true, initials: true, email: true, position: true, phone: true, lineId: true, mutedTypes: true } }),
    mgmt ? null : getWorkload(viewer.id, today),
    mgmt ? getTeamWorkload(today) : null,
    getCalendar(viewer, { from: today, to: addDays(today, 7), today, who: [viewer.id] }),
  ]);
  const { mutedTypes, ...values } = u;
  const muted = mutedTypes.split(",");

  return (
    <>
      <PageHeader title="โปรไฟล์" description="ข้อมูลของคุณและงานที่ดูแลอยู่" />
      <div className="grid items-start gap-4 lg:grid-cols-3 lg:grid-rows-[auto_1fr]">
        <ProfileCard values={{ ...values, role: mgmt ? "Management" : "Sale Engineer" }} />
        <div className="min-w-0 space-y-4 lg:col-span-2 lg:row-span-2">
          {work && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label="งานที่กำลังทำ" value={work.open} href="/jobs?status=OPEN" />
                <Stat label="ล่าช้า" value={work.overdue} href="/jobs?status=OVERDUE" bad />
                <Stat label="ส่งภายใน 14 วัน" value={work.dueSoon} href="/jobs?status=DUE_SOON" />
                <Stat label="ใบเสนอราคาที่ติดตาม" value={work.quotes} href="/quotations" />
              </div>
              <Panel title="งานที่ทำอยู่" description={`ยอดขายปี ${work.year}: ${formatThb(work.sales)} (ก่อน VAT)`} actions={<Link href="/jobs?status=OPEN" className={more}>ดูทั้งหมด</Link>}>
                {work.jobs.length === 0 ? (
                  <EmptyState title="ไม่มีงานที่กำลังทำ" />
                ) : (
                  <ul className="-my-2 divide-y">
                    {work.jobs.map((j) => {
                      const late = j.dueDate && j.dueDate < today;
                      return (
                        <li key={j.id}>
                          <Link href={`/jobs/${j.id}`} className="-mx-2 grid gap-x-4 gap-y-1.5 rounded-lg px-2 py-2.5 hover:bg-accent/50 sm:grid-cols-[1fr_140px_150px] sm:items-center">
                            <span className="min-w-0">
                              <span className="block text-sm font-medium break-words">{j.title}</span>
                              <span className="block text-xs text-muted-foreground">{j.customer.name}</span>
                            </span>
                            <span className="flex items-center gap-2 text-xs tabular-nums">
                              <ProgressBar value={j.progress} /> {j.progress}%
                            </span>
                            <span className="flex items-center gap-2 text-xs sm:flex-col sm:items-end sm:gap-1">
                              <StatusPill tone={late ? "bad" : JOB_STATUS[j.status].tone}>{late ? "ล่าช้า" : JOB_STATUS[j.status].label}</StatusPill>
                              <span className={late ? "text-danger" : "text-muted-foreground"}>{j.dueDate ? `ส่ง ${fmtDate(j.dueDate)}` : "ยังไม่มีกำหนดส่ง"}</span>
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Panel>
            </>
          )}
          {team && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <Stat label="งานเปิดของทีม" value={team.open} href="/jobs?status=OPEN" />
                <Stat label="ล่าช้า" value={team.overdue} href="/jobs?status=OVERDUE" bad />
                <Stat label="ยังไม่ระบุผู้รับผิดชอบ" value={team.unassigned} href="/jobs?status=OPEN&owner=none" />
              </div>
              <Panel title="งานของทีม" description="งานที่ยังไม่ส่งมอบ แยกตามคน">
                <ul className="-my-2 divide-y">
                  {team.people.map((p) => (
                    <li key={p.id}>
                      <Link href={`/jobs?status=OPEN&as=${p.id}`} className="-mx-2 flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 hover:bg-accent/50">
                        <span className="min-w-0 flex-1 text-sm">
                          <span className="font-medium">{p.initials}</span> <span className="text-muted-foreground">{p.name}</span>
                        </span>
                        {p.overdue > 0 && <StatusPill tone="bad">ล่าช้า {p.overdue}</StatusPill>}
                        <span className="w-16 text-right text-sm tabular-nums">{p.open} งาน</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Panel>
            </>
          )}
          <Panel title="7 วันข้างหน้าของคุณ" actions={<Link href="/calendar" className={more}>เปิดปฏิทิน</Link>}>
            {week.length === 0 ? <EmptyState title="ยังไม่มีกิจกรรม" hint="ลงนัดพบลูกค้า ประชุม หรืองานหน้างานได้ในปฏิทิน" /> : <ul className="-my-1 divide-y">{week.map((i) => <li key={i.key} className="py-2"><ItemLine item={i} showDate /></li>)}</ul>}
          </Panel>
        </div>
        <NotificationTypesForm types={NOTIFICATION_TYPES.filter((t) => mgmt || t !== "BELOW_TARGET").map((t) => ({ value: t, label: NOTIFICATION_LABEL[t], on: !muted.includes(t) }))} />
      </div>
    </>
  );
}
