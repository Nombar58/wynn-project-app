import type { Metadata } from "next";
import { FilterBar } from "@/components/shell/filter-bar";
import { EmptyState, PageHeader, StatusPill } from "@/components/shell/ui";
import { MarkAllReadButton } from "@/components/shell/mark-all-read";
import { NotificationLink } from "@/components/shell/notification-link";
import { getViewer } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { groupByDay } from "@/lib/domain/notify-group";
import { NOTIFICATION_LABEL, NOTIFICATION_TONE, ceDates } from "@/lib/domain/notify-labels";
import { startOfTodayUtc } from "@/lib/notifications";
import { sp, type SearchParams } from "@/lib/page-scope";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "การแจ้งเตือน" };

export default async function NotificationsPage({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await getViewer();
  const params = await searchParams;
  const type = sp(params.type), show = sp(params.show), q = sp(params.q);
  const items = await prisma.notification.findMany({
    where: { userId: viewer.id, ...(type ? { type } : {}), ...(show === "unread" ? { read: false } : {}), ...(q ? { OR: [{ title: { contains: q } }, { message: { contains: q } }] } : {}) },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  const days = groupByDay(items, startOfTodayUtc());
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="การแจ้งเตือน" description="งานล่าช้า ใกล้ถึงกำหนด รับเงิน และ Action Plan ของคุณ" actions={<MarkAllReadButton />} />
      <FilterBar
        searchPlaceholder="ค้นหาชื่องาน, หัวข้อ…"
        filters={[
          { name: "type", label: "ประเภท", options: Object.entries(NOTIFICATION_LABEL).map(([v, l]) => ({ value: v, label: l })) },
          { name: "show", label: "สถานะ", options: [{ value: "unread", label: "ยังไม่อ่าน" }] },
        ]}
      />
      {items.length === 0 ? (
        <EmptyState title={q || type || show ? "ไม่พบการแจ้งเตือนที่ตรงกับตัวกรอง" : "ไม่มีการแจ้งเตือน"} />
      ) : (
        days.map((d) => (
          <section key={d.key} className="mb-5">
            <h2 className="mb-2 text-sm font-semibold">{d.label} <span className="font-normal text-muted-foreground">· {d.items.length} รายการ</span></h2>
            <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
              {d.items.map((n) => (
                <li key={n.id}>
                  <NotificationLink id={n.id} read={n.read} href={n.link || "/notifications"} className={cn("flex items-start gap-3 px-4 py-3 hover:bg-accent/50", !n.read && "bg-primary/5")}>
                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", NOTIFICATION_TONE[n.type])} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cn("text-sm", !n.read && "font-semibold")}>{n.title}</span>
                        <StatusPill tone="neutral">{NOTIFICATION_LABEL[n.type] ?? n.type}</StatusPill>
                      </div>
                      <p className="text-sm text-muted-foreground">{ceDates(n.message)}</p>
                    </div>
                    {!n.read && <span className="text-xs whitespace-nowrap text-primary">ยังไม่อ่าน</span>}
                  </NotificationLink>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
