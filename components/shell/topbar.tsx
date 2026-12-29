"use client";

import Link from "next/link";
import { PanelLeft, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { saveTheme } from "@/app/(app)/shell-actions";
import { BrandLogo } from "./brand-logo";
import { GlobalSearch } from "./global-search";
import { useSidebar } from "./sidebar-state";
import { NotificationBell, type BellItem } from "./notification-bell";
import { ThemeToggle } from "./theme-toggle";

export function Topbar({
  unread,
  items,
  isMgmt,
}: {
  unread: number;
  items: BellItem[];
  isMgmt: boolean;
}) {
  const { collapsed, toggle } = useSidebar();
  return (
    <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur lg:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="-ml-2 hidden lg:inline-flex"
        onClick={toggle}
        aria-label={collapsed ? "ขยายเมนู" : "ย่อเมนู"}
        aria-expanded={!collapsed}
        title={`${collapsed ? "ขยายเมนู" : "ย่อเมนู"} (Ctrl+B)`}
      >
        <PanelLeft className="size-4" aria-hidden />
      </Button>
      <Link
        href="/"
        className="flex items-center lg:hidden"
        aria-label="หน้าหลัก"
      >
        <BrandLogo className="h-7" priority />
      </Link>
      <div className="flex flex-1 justify-end sm:justify-start">
        <GlobalSearch isMgmt={isMgmt} />
      </div>
      <Button asChild size="sm" className="h-9">
        <Link href="/jobs/new" aria-label="งานใหม่">
          <Plus className="size-4" aria-hidden />{" "}
          <span className="hidden sm:inline">งานใหม่</span>
        </Link>
      </Button>
      <ThemeToggle onChange={(t) => void saveTheme(t)} />
      <NotificationBell unread={unread} items={items} />
    </header>
  );
}
