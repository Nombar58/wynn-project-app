"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { saveTheme } from "@/app/(app)/shell-actions";
import { NotificationBell, type BellItem } from "./notification-bell";
import { SidebarContent, type ShellUser } from "./sidebar";
import { ThemeToggle } from "./theme-toggle";

export function Topbar({ user, unread, items }: { user: ShellUser; unread: number; items: BellItem[] }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur lg:px-6">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="เปิดเมนู">
            <Menu className="size-5" aria-hidden />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-64 bg-sidebar p-0">
          <SheetTitle className="sr-only">เมนู</SheetTitle>
          <SidebarContent user={user} onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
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
