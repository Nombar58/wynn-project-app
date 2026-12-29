import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  description,
  icon: Icon,
  actions,
  className,
  compact,
  children,
}: {
  title?: string;
  description?: React.ReactNode;
  icon?: LucideIcon;
  actions?: React.ReactNode;
  className?: string;
  /** tighter on phones, for cards two in a row */
  compact?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("min-w-0 rounded-2xl border bg-card text-card-foreground", className)}>
      {(title || actions) && (
        <div className={cn("flex items-start justify-between gap-3 px-5 pt-4", compact && "px-3.5 pt-3 sm:px-5 sm:pt-4")}>
          <div className="flex items-start gap-3">
            {Icon && (
              <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border bg-background", compact && "hidden sm:flex")}>
                <Icon className="size-4 text-muted-foreground" aria-hidden />
              </span>
            )}
            <div>
              {title && <h2 className="text-sm font-semibold">{title}</h2>}
              {description && <p className="text-xs text-muted-foreground">{description}</p>}
            </div>
          </div>
          {actions}
        </div>
      )}
      <div className={cn("p-5 pt-4", compact && "p-3.5 pt-2 sm:p-5 sm:pt-4")}>{children}</div>
    </section>
  );
}

export function KpiCard({
  title,
  subtitle,
  value,
  suffix,
  badge,
  icon,
  footer,
  chart,
}: {
  title: string;
  subtitle?: string;
  value: React.ReactNode;
  suffix?: React.ReactNode;
  badge?: React.ReactNode;
  icon?: LucideIcon;
  footer?: React.ReactNode;
  chart?: React.ReactNode;
}) {
  return (
    <Panel title={title} description={subtitle} icon={icon} compact>
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">{value}</span>
        {suffix && <span className="text-sm text-muted-foreground">{suffix}</span>}
        {badge}
      </div>
      {chart && <div className="mt-3">{chart}</div>}
      {footer && <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">{footer}</div>}
    </Panel>
  );
}

/** Two KPI cards a row on phones, four on wide screens. */
export function KpiGrid({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4", className)}>{children}</div>;
}

export type Tone = "good" | "warn" | "bad" | "info" | "neutral";

const TONE: Record<Tone, string> = {
  good: "bg-success/12 text-success ring-success/25",
  warn: "bg-warning/12 text-warning ring-warning/25",
  bad: "bg-danger/12 text-danger ring-danger/25",
  info: "bg-info/12 text-info ring-info/25",
  neutral: "bg-muted text-muted-foreground ring-border",
};

export function StatusPill({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Dot({ className }: { className: string }) {
  return <span className={cn("inline-block size-2 rounded-full", className)} aria-hidden />;
}

export function ProgressBar({ value, tone = "info" }: { value: number; tone?: Tone }) {
  const color = { good: "bg-success", warn: "bg-warning", bad: "bg-danger", info: "bg-primary", neutral: "bg-muted-foreground" }[tone];
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full", color)} style={{ width: `${v}%` }} />
    </div>
  );
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-10 text-center">
      <p className="text-sm font-medium">{title}</p>
      {hint && <p className="max-w-sm text-xs text-muted-foreground">{hint}</p>}
      {action}
    </div>
  );
}
