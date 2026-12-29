"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { EmptyState } from "@/components/shell/ui";
import { Button } from "@/components/ui/button";
import type { ActivityValues, CalendarItem } from "@/lib/calendar/kinds";
import type { CalendarView } from "@/lib/calendar/range";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ActivityDialog, blankActivity, type ActivityOpts } from "./activity-dialog";
import { ItemLine, iconOf, kindOf, toneOf } from "./item-line";

const WEEKDAYS = ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."];
const LONG = ["จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์", "อาทิตย์"];
const weekday = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
const MAX = 3;

function Chip({ item, showOwner, wrap, onOpen }: { item: CalendarItem; showOwner: boolean; wrap: boolean; onOpen: (i: CalendarItem) => void }) {
  const Icon = iconOf(item);
  const full = [item.time, kindOf(item), item.title, item.sub, item.owner, item.late && "เลยกำหนด", item.done && "เสร็จแล้ว"].filter(Boolean).join(" · ");
  const cls = cn("flex w-full gap-1 rounded px-1.5 py-0.5 text-left text-xs hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none dark:hover:brightness-125", toneOf(item), wrap ? "items-start" : "items-center");
  const body = (
    <>
      <Icon className={cn("size-3 shrink-0", wrap && "mt-0.5")} aria-hidden />
      <span className={cn(wrap ? "min-w-0 break-words" : "truncate", item.done && "line-through")}>
        {item.time && <span className="tabular-nums">{item.time.slice(0, 5)} </span>}
        {showOwner && item.owner && <span className="font-semibold">{item.owner} </span>}
        {item.title}
      </span>
    </>
  );
  return item.activity ? (
    <button type="button" className={cls} title={full} aria-label={full} onClick={() => onOpen(item)}>
      {body}
    </button>
  ) : (
    <Link href={item.href!} className={cls} title={full} aria-label={full}>
      {body}
    </Link>
  );
}

export function CalendarBoard({ view, day, days, today, items, opts, addFor, showOwner, query }: {
  view: CalendarView;
  day: string;
  days: string[];
  today: string;
  items: CalendarItem[];
  opts: ActivityOpts;
  addFor: string; // whose entry a new one is
  showOwner: boolean;
  query: string; // filters to keep on day links
}) {
  const [editing, setEditing] = useState<ActivityValues | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const on = (d: string) => items.filter((i) => i.date <= d && i.endDate >= d);
  const open = (i: CalendarItem) => setEditing(i.activity);
  const add = (d: string) => setEditing(blankActivity(d, addFor));
  const dayHref = (d: string) => `/calendar?view=day&date=${d}${query}`;
  const month = day.slice(0, 7);
  const selected = picked && days.includes(picked) ? picked : day;

  const list = (d: string) => on(d).map((i) => <li key={i.key}><ItemLine item={i} showOwner={showOwner} onOpen={open} /></li>);
  const addButton = (d: string) => (
    <Button variant="ghost" size="icon" className="size-11 text-muted-foreground sm:size-7" aria-label={`เพิ่มกิจกรรม ${fmtDate(d)}`} onClick={() => add(d)}>
      <Plus className="size-4" aria-hidden />
    </Button>
  );
  const number = (d: string) => <span className={cn("flex size-6 items-center justify-center rounded-full text-xs tabular-nums", d === today && "bg-primary font-semibold text-primary-foreground")}>{Number(d.slice(8))}</span>;

  const grid = (
    <div className="hidden overflow-hidden rounded-2xl border bg-card md:block">
      <div className="grid grid-cols-7 border-b text-center text-xs text-muted-foreground" aria-hidden>
        {WEEKDAYS.map((w) => <div key={w} className="py-2">{w}</div>)}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d, n) => {
          const all = on(d);
          const shown = view === "month" && all.length > MAX + 1 ? all.slice(0, MAX) : all;
          return (
            <section key={d} aria-label={`${LONG[weekday(d)]} ${fmtDate(d)}`} onClick={(e) => e.target === e.currentTarget && add(d)} className={cn("group min-w-0 cursor-pointer p-1.5", n % 7 && "border-l", n >= 7 && "border-t", view === "month" ? "min-h-28" : "min-h-80", view === "month" && !d.startsWith(month) && "bg-muted/40")}>
              <div className="mb-1 flex items-center justify-between">
                <Link href={dayHref(d)} aria-label={`ดูวันที่ ${fmtDate(d)}`} className={cn("rounded-full hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none", view === "month" && !d.startsWith(month) && "text-muted-foreground")}>{number(d)}</Link>
                <span className="opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">{addButton(d)}</span>
              </div>
              <ul className="space-y-1">
                {shown.map((i) => <li key={i.key}><Chip item={i} showOwner={showOwner} wrap={view === "week"} onOpen={open} /></li>)}
                {shown.length < all.length && (
                  <li>
                    <Link href={dayHref(d)} className="block rounded px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground" aria-label={`อีก ${all.length - shown.length} รายการ วันที่ ${fmtDate(d)}`}>+{all.length - shown.length} รายการ</Link>
                  </li>
                )}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );

  const phoneMonth = (
    <div className="md:hidden">
      <div className="rounded-2xl border bg-card p-1.5">
        <div className="grid grid-cols-7 text-center text-xs text-muted-foreground" aria-hidden>
          {WEEKDAYS.map((w) => <div key={w} className="py-1.5">{w}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d) => {
            const all = on(d);
            return (
              <button key={d} type="button" aria-pressed={d === selected} aria-label={`${fmtDate(d)} ${all.length} รายการ`} onClick={() => setPicked(d)}
                className={cn("flex min-h-12 flex-col items-center gap-0.5 rounded-lg py-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none", d === selected && "bg-accent ring-1 ring-primary", !d.startsWith(month) && "text-muted-foreground")}>
                {number(d)}
                {all.length > 0 && <span className={cn("rounded-full px-1.5 text-xs leading-4 tabular-nums", all.some((i) => i.late) ? "bg-danger/12 text-danger" : "bg-primary/12 text-primary")}>{all.length}</span>}
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold">{LONG[weekday(selected)]} {fmtDate(selected)}</h2>
        {addButton(selected)}
      </div>
      {on(selected).length ? <ul>{list(selected)}</ul> : <p className="py-3 text-sm text-muted-foreground">ไม่มีรายการในวันนี้</p>}
    </div>
  );

  const phoneWeek = (
    <div className="space-y-3 md:hidden">
      {days.map((d) => (
        <section key={d} className="rounded-2xl border bg-card px-4 py-2">
          <div className="flex items-center justify-between">
            <h2 className={cn("text-sm font-semibold", d === today && "text-primary")}>{LONG[weekday(d)]} {fmtDate(d)}{d === today && " · วันนี้"}</h2>
            {addButton(d)}
          </div>
          <ul>{list(d)}</ul>
        </section>
      ))}
    </div>
  );

  let dayView = null;
  if (view === "day") {
    const owners = [...new Set(on(day).map((i) => i.owner))].sort();
    dayView = owners.length === 0 ? (
      <EmptyState title="ไม่มีรายการในวันนี้" action={<Button variant="outline" size="sm" onClick={() => add(day)}><Plus className="size-4" aria-hidden /> เพิ่มกิจกรรม</Button>} />
    ) : (
      <div className="space-y-3">
        {owners.map((o) => (
          <section key={o} className="rounded-2xl border bg-card px-4 py-3">
            {showOwner && <h2 className="mb-1 text-sm font-semibold">{o || "ยังไม่ระบุผู้รับผิดชอบ"}</h2>}
            <ul>{on(day).filter((i) => i.owner === o).map((i) => <li key={i.key}><ItemLine item={i} onOpen={open} /></li>)}</ul>
          </section>
        ))}
      </div>
    );
  }

  return (
    <>
      {dayView ?? <>{grid}{view === "month" ? phoneMonth : phoneWeek}</>}
      <ActivityDialog values={editing} opts={opts} onClose={() => setEditing(null)} />
    </>
  );
}
