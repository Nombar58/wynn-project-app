import Link from "next/link";
import { AlertTriangle, Banknote, Check, Circle, FileText, Flag, MapPin, Package, Phone, Truck, Users, Wrench, type LucideIcon } from "lucide-react";
import { ACTIVITY_LABEL, KIND_LABEL, type CalendarItem, type Kind } from "@/lib/calendar/kinds";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const KIND_ICON: Record<Kind, LucideIcon> = { ACTIVITY: Users, JOB: Package, MILESTONE: Flag, BILLING: Banknote, QUOTE: FileText, ISSUE: AlertTriangle };
const TYPE_ICON = { VISIT: MapPin, MEETING: Users, CALL: Phone, SITE: Wrench, DELIVERY: Truck, OTHER: Circle } as const;

const KIND_TONE: Record<Kind, string> = {
  ACTIVITY: "bg-primary/12 text-primary",
  JOB: "bg-warning/12 text-warning",
  MILESTONE: "bg-info/12 text-info",
  BILLING: "bg-success/12 text-success",
  QUOTE: "bg-muted text-foreground",
  ISSUE: "bg-muted text-foreground",
};

export const iconOf = (i: CalendarItem): LucideIcon => (i.done ? Check : i.activity ? TYPE_ICON[i.activity.type] : KIND_ICON[i.kind]);
export const toneOf = (i: CalendarItem) => (i.done ? "bg-muted text-muted-foreground" : i.late ? "bg-danger/12 text-danger" : KIND_TONE[i.kind]);
export const kindOf = (i: CalendarItem) => (i.activity ? ACTIVITY_LABEL[i.activity.type] : KIND_LABEL[i.kind]);

/** Full-width row: agenda, day view, overdue list and profile. */
export function ItemLine({ item, showDate, showOwner, onOpen }: { item: CalendarItem; showDate?: boolean; showOwner?: boolean; onOpen?: (i: CalendarItem) => void }) {
  const Icon = iconOf(item);
  const when = [showDate && fmtDate(item.date), item.time && `${item.time} น.`].filter(Boolean).join(" · ");
  const body = (
    <>
      <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg", toneOf(item))}>
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block text-sm font-medium break-words", item.done && "text-muted-foreground line-through")}>{item.title}</span>
        <span className="block text-xs text-muted-foreground">
          {[when, kindOf(item), item.sub].filter(Boolean).join(" · ")}
          {item.late && <span className="font-medium text-danger"> · เลยกำหนด</span>}
          {item.done && <span className="sr-only"> · เสร็จแล้ว</span>}
        </span>
      </span>
      {showOwner && <span className="mt-1 text-xs font-medium text-muted-foreground">{item.owner || "ไม่ระบุ"}</span>}
    </>
  );
  const cls = "-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-start gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";
  if (onOpen && item.activity) return <button type="button" className={cls} onClick={() => onOpen(item)}>{body}</button>;
  return <Link href={item.href ?? `/calendar?view=day&date=${item.date}`} className={cls}>{body}</Link>;
}
