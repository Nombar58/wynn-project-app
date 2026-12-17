"use client";

import Link from "next/link";
import { BarChart3, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { saveTheme } from "@/app/(app)/shell-actions";
import { NotificationBell, type BellItem } from "./notification-bell";
import { ThemeToggle } from "./theme-toggle";

export function Topbar({ unread, items }: { unread: number; items: BellItem[] }) {
  return (
    <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur lg:px-6">
      <Link href="/" className="flex items-center gap-2 lg:hidden" aria-label="หน้าหลัก">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <BarChart3 className="size-4" aria-hidden />
        </span>
        <span className="text-sm font-semibold">Wynn Group</span>
      </Link>
      <div className="flex-1" />
      <Button asChild size="sm" className="h-9">
        <Link href="/jobs/new">
          <Plus className="size-4" aria-hidden /> <span className="hidden sm:inline">งานใหม่</span>
        </Link>
      </Button>
      <ThemeToggle onChange={(t) => void saveTheme(t)} />
      <NotificationBell unread={unread} items={items} />
    </header>
  );
}
