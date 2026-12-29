"use client";

import Link from "next/link";
import { useTransition } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { markAllRead } from "@/app/(app)/shell-actions";
import { NotificationLink } from "@/components/shell/notification-link";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { NOTIFICATION_TONE, ceDates } from "@/lib/domain/notify-labels";

export type BellItem = { id: string; type: string; title: string; message: string; link: string; read: boolean; createdAt: string };

export function NotificationBell({ unread, items }: { unread: number; items: BellItem[] }) {
  const [pending, start] = useTransition();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`การแจ้งเตือน ยังไม่อ่าน ${unread} รายการ`}>
          <Bell className="size-4" aria-hidden />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="text-sm font-semibold">การแจ้งเตือน</div>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            disabled={pending || unread === 0}
            onClick={() => start(() => markAllRead())}
          >
            <CheckCheck className="size-3.5" aria-hidden /> อ่านทั้งหมด
          </Button>
        </div>
        <ul className="max-h-96 overflow-y-auto">
          {items.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted-foreground">ไม่มีการแจ้งเตือน</li>}
          {items.map((n) => (
            <li key={n.id} className="border-b last:border-0">
              <NotificationLink
                id={n.id}
                read={n.read}
                href={n.link || "/notifications"}
                className={cn("flex gap-3 px-4 py-3 hover:bg-accent", !n.read && "bg-primary/5")}
              >
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", NOTIFICATION_TONE[n.type] ?? "bg-muted-foreground")} aria-hidden />
                <span className="min-w-0">
                  <span className={cn("block text-sm", !n.read && "font-medium")}>{n.title}</span>
                  <span className="line-clamp-2 block text-xs text-muted-foreground">{ceDates(n.message)}</span>
                </span>
              </NotificationLink>
            </li>
          ))}
        </ul>
        <div className="border-t p-2">
          <Button asChild variant="ghost" size="sm" className="w-full">
            <Link href="/notifications">ดูทั้งหมด</Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
