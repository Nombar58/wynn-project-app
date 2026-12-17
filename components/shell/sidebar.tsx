"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV } from "./nav";
import { UserMenu } from "./user-menu";

export type ShellUser = { name: string; initials: string; role: "MANAGEMENT" | "SALE_ENGINEER" };

export function SidebarContent({ user, onNavigate }: { user: ShellUser; onNavigate?: () => void }) {
  const pathname = usePathname();
  const isMgmt = user.role === "MANAGEMENT";
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center gap-2.5 px-4">
        <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <BarChart3 className="size-4" aria-hidden />
        </div>
        <div className="leading-tight">
          <div className="text-sm font-semibold">Wynn Group</div>
          <div className="text-xs text-muted-foreground">Sales Tracker</div>
        </div>
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-3" aria-label="เมนูหลัก">
        {NAV.map((g) => {
          const items = g.items.filter((i) => !i.managementOnly || isMgmt);
          if (!items.length) return null;
          return (
            <div key={g.label}>
              <div className="px-2 pb-1.5 text-xs font-medium text-muted-foreground">{g.label}</div>
              <ul className="space-y-0.5">
                {items.map((i) => {
                  const active =
                    i.href === "/" ? pathname === "/" : pathname.startsWith(i.href.split("/").slice(0, 2).join("/"));
                  return (
                    <li key={i.href}>
                      <Link
                        href={i.href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors",
                          active
                            ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                            : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
                        )}
                      >
                        <i.icon className="size-4 shrink-0" aria-hidden />
                        {i.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
      <div className="border-t p-3">
        <UserMenu user={user} />
      </div>
    </div>
  );
}

export function Sidebar({ user }: { user: ShellUser }) {
  return (
    <aside className="no-print sticky top-0 hidden h-dvh w-60 shrink-0 border-r bg-sidebar lg:block">
      <SidebarContent user={user} />
    </aside>
  );
}
