import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar } from "@/components/shell/filter-bar";
import { EmptyState, PageHeader, StatusPill } from "@/components/shell/ui";
import { MarkAllReadButton } from "@/components/shell/mark-all-read";
import { getViewer } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { NOTIFICATION_LABEL, NOTIFICATION_TONE } from "@/lib/domain/notify-labels";
import { fmtDate } from "@/lib/format";
import { sp, type SearchParams } from "@/lib/page-scope";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "การแจ้งเตือน" };

export default async function NotificationsPage({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await getViewer();
  const params = await searchParams;
  const type = sp(params.type), show = sp(params.show);
  const items = await prisma.notification.findMany({
    where: { userId: viewer.id, ...(type ? { type } : {}), ...(show === "unread" ? { read: false } : {}) },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="การแจ้งเตือน" description="งานล่าช้า ใกล้ถึงกำหนด รับเงิน และ Action Plan ของคุณ" actions={<MarkAllReadButton />} />
      <FilterBar
        filters={[
          { name: "type", label: "ประเภท", options: Object.entries(NOTIFICATION_LABEL).map(([v, l]) => ({ value: v, label: l })) },
          { name: "show", label: "สถานะ", options: [{ value: "unread", label: "ยังไม่อ่าน" }] },
        ]}
      />
      {items.length === 0 ? (
        <EmptyState title="ไม่มีการแจ้งเตือน" />
      ) : (
        <ul className="divide-y rounded-2xl border bg-card">
          {items.map((n) => (
            <li key={n.id}>
              <Link href={n.link || "#"} className={cn("flex items-start gap-3 px-4 py-3 hover:bg-accent/50", !n.read && "bg-primary/5")}>
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", NOTIFICATION_TONE[n.type])} aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("text-sm", !n.read && "font-semibold")}>{n.title}</span>
                    <StatusPill tone="neutral">{NOTIFICATION_LABEL[n.type] ?? n.type}</StatusPill>
                  </div>
                  <p className="text-sm text-muted-foreground">{n.message}</p>
                </div>
                <span className="text-xs whitespace-nowrap text-muted-foreground">{fmtDate(n.createdAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
