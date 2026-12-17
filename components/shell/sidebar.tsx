"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import mark from "@/public/wynn-mark.png";
import { BrandLogo } from "./brand-logo";
import { NAV } from "./nav";
import { useSidebar } from "./sidebar-state";
import { UserMenu } from "./user-menu";

export type ShellUser = { name: string; initials: string; role: "MANAGEMENT" | "SALE_ENGINEER" };

/** Tooltip only when the label is hidden (collapsed rail). */
function Tip({ label, show, children }: { label: string; show: boolean; children: React.ReactElement }) {
  if (!show) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

export function SidebarContent({ user, onNavigate, collapsed = false }: { user: ShellUser; onNavigate?: () => void; collapsed?: boolean }) {
  const pathname = usePathname();
  const isMgmt = user.role === "MANAGEMENT";
  return (
    <div className="flex h-full flex-col">
      <Link
        href="/"
        onClick={onNavigate}
        className={cn("flex flex-col justify-center gap-1 pt-4 pb-2", collapsed ? "items-center px-2" : "items-start px-4")}
        aria-label="Wynn Seger Corporation · Sales Tracker หน้าหลัก"
      >
        {collapsed ? (
          <Image src={mark} alt="" unoptimized priority className="size-9 object-contain dark:brightness-125" />
        ) : (
          <>
            <BrandLogo className="h-9" priority />
            <span className="pl-0.5 text-[11px] font-medium tracking-wide whitespace-nowrap text-muted-foreground">SALES TRACKER</span>
          </>
        )}
      </Link>
      <nav className={cn("flex-1 overflow-x-hidden overflow-y-auto py-3", collapsed ? "space-y-2 px-2" : "space-y-5 px-3")} aria-label="เมนูหลัก">
        {NAV.map((g, gi) => {
          const items = g.items.filter((i) => !i.managementOnly || isMgmt);
          if (!items.length) return null;
          return (
            <div key={g.label}>
              {collapsed ? (
                gi > 0 && <div className="mx-2 mb-2 border-t" aria-hidden />
              ) : (
                <div className="px-2 pb-1.5 text-xs font-medium whitespace-nowrap text-muted-foreground">{g.label}</div>
              )}
              <ul className="space-y-0.5">
                {items.map((i) => {
                  const active = i.href === "/" ? pathname === "/" : pathname.startsWith(i.href.split("/").slice(0, 2).join("/"));
                  return (
                    <li key={i.href}>
                      <Tip label={i.label} show={collapsed}>
                        <Link
                          href={i.href}
                          onClick={onNavigate}
                          aria-current={active ? "page" : undefined}
                          aria-label={collapsed ? i.label : undefined}
                          className={cn(
                            "flex h-9 items-center gap-2.5 rounded-lg text-sm whitespace-nowrap transition-colors",
                            collapsed ? "justify-center px-0" : "px-2.5",
                            active
                              ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                              : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
                          )}
                        >
                          <i.icon className="size-4 shrink-0" aria-hidden />
                          {!collapsed && i.label}
                        </Link>
                      </Tip>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
      <div className={cn("border-t", collapsed ? "p-2" : "p-3")}>
        <UserMenu user={user} compact={collapsed} />
      </div>
    </div>
  );
}

export function Sidebar({ user }: { user: ShellUser }) {
  const { collapsed, toggle } = useSidebar();
  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        "no-print group/sidebar sticky top-0 hidden h-dvh shrink-0 border-r bg-sidebar transition-[width] duration-200 ease-out motion-reduce:transition-none lg:block",
        collapsed ? "w-14" : "w-60",
      )}
    >
      <SidebarContent user={user} collapsed={collapsed} />
      {/* edge handle, like the reference: click the border to collapse/expand */}
      <button
        type="button"
        onClick={toggle}
        aria-label={collapsed ? "ขยายเมนู" : "ย่อเมนู"}
        title={collapsed ? "ขยายเมนู (Ctrl+B)" : "ย่อเมนู (Ctrl+B)"}
        className="absolute inset-y-0 -right-2 z-10 w-4 cursor-ew-resize after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:bg-transparent after:transition-colors hover:after:bg-border focus-visible:after:bg-ring focus-visible:outline-none"
      />
    </aside>
  );
}
