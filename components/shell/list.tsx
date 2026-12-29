import Link from "next/link";
import { ArrowDown, ArrowUp } from "lucide-react";
import { TableHead } from "@/components/ui/table";
import { cn } from "@/lib/utils";

/** The table of a list page: shown from lg up (cards below that), with a header that stays under the top bar from xl up. */
export function DataTable({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "hidden rounded-2xl border bg-card lg:block",
        "xl:[&_[data-slot=table-container]]:overflow-visible xl:[&_th]:sticky xl:[&_th]:top-14 xl:[&_th]:z-10 [&_th]:bg-card [&_th]:shadow-[inset_0_-1px_0_var(--border)]",
        "[&_th:first-child]:rounded-tl-2xl [&_th:last-child]:rounded-tr-2xl",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function SortHead({ label, href, dir, className }: { label: string; href: string; dir?: "asc" | "desc"; className?: string }) {
  const Icon = dir === "desc" ? ArrowDown : ArrowUp;
  return (
    <TableHead aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none"} className={className}>
      <Link href={href} scroll={false} className={cn("group inline-flex items-center gap-1 rounded hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none", dir && "text-primary")}>
        {label}
        <Icon className={cn("size-3.5", !dir && "opacity-0 group-hover:opacity-40 group-focus-visible:opacity-40")} aria-hidden />
      </Link>
    </TableHead>
  );
}

/** Phone and tablet version of a list: one card a row, two columns on tablets. */
export function CardList({ className, children }: { className?: string; children: React.ReactNode }) {
  return <ul className={cn("grid gap-3 md:grid-cols-2 lg:hidden", className)}>{children}</ul>;
}

/** `href` makes the whole card tappable; put controls in `actions`, which stay on top of that link. */
export function ListCard({
  title,
  href,
  sub,
  pills,
  value,
  meta,
  actions,
  className,
  children,
}: {
  title: string;
  href?: string;
  sub?: React.ReactNode;
  pills?: React.ReactNode;
  value?: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <li className={cn("relative flex min-w-0 flex-col gap-2 rounded-2xl border bg-card p-4", href && "active:bg-accent/60", className)}>
      {pills && <div className="flex flex-wrap items-center gap-1.5">{pills}</div>}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {href ? (
            <Link href={href} className="line-clamp-2 text-sm font-medium break-words after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
              {title}
            </Link>
          ) : (
            <div className="line-clamp-2 text-sm font-medium break-words">{title}</div>
          )}
          {sub && <div className="mt-0.5 truncate text-xs text-muted-foreground">{sub}</div>}
        </div>
        {value && <div className="shrink-0 text-right text-sm font-semibold tabular-nums">{value}</div>}
      </div>
      {children}
      {(meta || actions) && (
        <div className="mt-auto flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex min-w-0 flex-wrap gap-x-3 gap-y-0.5">{meta}</div>
          {actions && <div className="relative z-10 -my-1 shrink-0">{actions}</div>}
        </div>
      )}
    </li>
  );
}

/** Row of quick filters or views; scrolls sideways when it does not fit. */
export function LinkTabs({ label, tabs }: { label: string; tabs: { href: string; label: string; count?: number; active: boolean; alert?: boolean }[] }) {
  return (
    <nav aria-label={label} className="-mx-4 mb-3 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0">
      <ul className="flex w-max gap-1">
        {tabs.map((t) => (
          <li key={t.label}>
            <Link
              href={t.href}
              scroll={false}
              aria-current={t.active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm whitespace-nowrap sm:min-h-9 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
                t.active ? "bg-primary font-medium text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              {t.label}
              {t.count != null && (
                <span className={cn("rounded-md px-1.5 text-xs tabular-nums", t.active ? "bg-primary-foreground/20" : t.alert && t.count > 0 ? "bg-danger/12 text-danger" : "bg-muted")}>{t.count}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
