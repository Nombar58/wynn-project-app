"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, BriefcaseBusiness, Building2, LayoutDashboard, Menu, type LucideIcon } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { SidebarContent, type ShellUser } from "./sidebar";

const ITEMS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "หน้าหลัก", icon: LayoutDashboard },
  { href: "/jobs", label: "งาน", icon: BriefcaseBusiness },
  { href: "/customers", label: "ลูกค้า", icon: Building2 },
  { href: "/notifications", label: "แจ้งเตือน", icon: Bell },
];

const cell = "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors";

/** Mobile/tablet tab bar (hidden on lg+, where the sidebar is shown). */
export function BottomNav({ user, unread }: { user: ShellUser; unread: number }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  return (
    <nav
      aria-label="เมนูด่วน"
      className="no-print fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto flex max-w-xl">
        {ITEMS.map((i) => {
          const on = active(i.href);
          return (
            <li key={i.href} className="flex flex-1">
              <Link href={i.href} aria-current={on ? "page" : undefined} className={cn(cell, on ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
                <span className="relative">
                  <i.icon className="size-5" aria-hidden />
                  {i.href === "/notifications" && unread > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] leading-4 text-white tabular-nums">
                      {unread > 99 ? "99+" : unread}
                    </span>
                  )}
                </span>
                {i.label}
                {i.href === "/notifications" && unread > 0 && <span className="sr-only">ยังไม่ได้อ่าน {unread} รายการ</span>}
              </Link>
            </li>
          );
        })}
        <li className="flex flex-1">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger className={cn(cell, "text-muted-foreground hover:text-foreground")}>
              <Menu className="size-5" aria-hidden />
              เมนู
            </SheetTrigger>
            <SheetContent side="left" className="w-64 bg-sidebar p-0">
              <SheetTitle className="sr-only">เมนูทั้งหมด</SheetTitle>
              <SidebarContent user={user} onNavigate={() => setOpen(false)} />
            </SheetContent>
          </Sheet>
        </li>
      </ul>
    </nav>
  );
}
