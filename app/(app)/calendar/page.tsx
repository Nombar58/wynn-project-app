import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { AddActivityButton, type ActivityOpts } from "@/components/calendar/activity-dialog";
import { CalendarBoard } from "@/components/calendar/board";
import { ItemLine, KIND_ICON } from "@/components/calendar/item-line";
import { PageHeader } from "@/components/shell/ui";
import { getViewer } from "@/lib/auth/session";
import { KINDS, KIND_LABEL, type Kind } from "@/lib/calendar/kinds";
import { addDays, calendarRange, daysOf, isoDay, parseDay, parseView, shiftDay, type CalendarView } from "@/lib/calendar/range";
import { prisma } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { startOfTodayUtc } from "@/lib/notifications";
import { sp, type SearchParams } from "@/lib/page-scope";
import { getCalendar } from "@/lib/queries/calendar";
import { customerWhere, isManagement, ownerWhere } from "@/lib/scope-core";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "ปฏิทินงาน" };

const monthName = new Intl.DateTimeFormat("th-TH-u-ca-gregory", { month: "long", year: "numeric", timeZone: "UTC" });
const VIEWS: { value: CalendarView; label: string }[] = [{ value: "day", label: "วัน" }, { value: "week", label: "สัปดาห์" }, { value: "month", label: "เดือน" }];
const focus = "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";
const chip = (on: boolean) => cn("inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm transition-colors sm:min-h-8 sm:px-2.5 sm:text-xs", focus, on ? "border-primary/40 bg-primary/12 font-medium text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground");
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export default async function CalendarPage({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await getViewer();
  const mgmt = isManagement(viewer);
  const params = await searchParams;
  const today = startOfTodayUtc();
  const view = parseView(sp(params.view));
  const day = parseDay(sp(params.date), today);
  const range = calendarRange(view, day);

  const people = mgmt ? await prisma.user.findMany({ where: { active: true }, orderBy: [{ role: "desc" }, { initials: "asc" }], select: { id: true, name: true, initials: true } }) : [];
  const who = sp(params.who).split(",").filter((id) => people.some((p) => p.id === id));
  const kinds = sp(params.kinds).split(",").filter((k): k is Kind => KINDS.includes(k as Kind));

  const subject = mgmt ? null : viewer.id;
  const [items, overdue, jobs, customers] = await Promise.all([
    getCalendar(viewer, { ...range, today, who, kinds }),
    getCalendar(viewer, { to: today, today, who, kinds: (kinds.length ? kinds : [...KINDS]).filter((k) => k !== "ACTIVITY") }).then((all) => (kinds.length === 1 && kinds[0] === "ACTIVITY" ? [] : all)),
    prisma.job.findMany({ where: { ...ownerWhere(subject), status: { notIn: ["PAID", "CANCELLED"] } }, orderBy: { title: "asc" }, select: { id: true, title: true, customer: { select: { name: true } } } }),
    prisma.customer.findMany({ where: customerWhere(subject), orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  const opts: ActivityOpts = { people, jobs: jobs.map((j) => ({ id: j.id, label: `${j.title} · ${j.customer.name}` })), customers };
  const addFor = who.length === 1 ? who[0] : viewer.id;
  const filters = (w: string[], k: Kind[]) => `${w.length ? `&who=${w.join(",")}` : ""}${k.length ? `&kinds=${k.join(",")}` : ""}`;
  const url = (o: { view?: CalendarView; day?: Date; who?: string[]; kinds?: Kind[] } = {}) => `/calendar?view=${o.view ?? view}&date=${isoDay(o.day ?? day)}${filters(o.who ?? who, o.kinds ?? kinds)}`;
  const heading = view === "month" ? monthName.format(day) : view === "week" ? `${fmtDate(range.from)} – ${fmtDate(addDays(range.to, -1))}` : fmtDate(day);
  const unit = { day: "วัน", week: "สัปดาห์", month: "เดือน" }[view];
  const step = cn("flex size-11 items-center justify-center rounded-lg border hover:bg-accent sm:size-9", focus);

  const chips = (
    <>
      {mgmt && (
        <nav aria-label="กรองตามคน" className="flex flex-wrap items-center gap-1.5">
          <Link href={url({ who: [] })} aria-current={who.length === 0 ? "true" : undefined} className={chip(who.length === 0)}>ทุกคน</Link>
          {people.map((p) => (
            <Link key={p.id} href={url({ who: toggle(who, p.id) })} aria-current={who.includes(p.id) ? "true" : undefined} title={p.name} className={chip(who.includes(p.id))}>{p.initials}</Link>
          ))}
        </nav>
      )}
      <nav aria-label="กรองตามชนิด" className="flex flex-wrap items-center gap-1.5">
        <Link href={url({ kinds: [] })} aria-current={kinds.length === 0 ? "true" : undefined} className={chip(kinds.length === 0)}>ทุกชนิด</Link>
        {KINDS.map((k) => {
          const Icon = KIND_ICON[k];
          return (
            <Link key={k} href={url({ kinds: toggle(kinds, k) })} aria-current={kinds.includes(k) ? "true" : undefined} className={chip(kinds.includes(k))}>
              <Icon className="size-3.5" aria-hidden /> {KIND_LABEL[k]}
            </Link>
          );
        })}
      </nav>
    </>
  );

  return (
    <>
      <PageHeader
        title="ปฏิทินงาน"
        description={mgmt ? "กิจกรรมและกำหนดต่างๆ ของทุกคน" : "กิจกรรมและกำหนดต่างๆ ของคุณ"}
        actions={<AddActivityButton date={isoDay(view === "month" && today >= range.from && today < range.to ? today : day)} ownerId={addFor} opts={opts} />}
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Link href={url({ day: shiftDay(view, day, -1) })} className={step} aria-label={`${unit}ก่อนหน้า`}><ChevronLeft className="size-4" aria-hidden /></Link>
        <Link href={url({ day: shiftDay(view, day, 1) })} className={step} aria-label={`${unit}ถัดไป`}><ChevronRight className="size-4" aria-hidden /></Link>
        <Link href={url({ day: today })} className={cn("flex h-11 items-center rounded-lg border px-3 text-sm hover:bg-accent sm:h-9", focus)}>วันนี้</Link>
        <h2 className="order-first w-full text-base font-semibold sm:order-none sm:ml-1 sm:w-auto" aria-live="polite">{heading}</h2>
        <nav aria-label="มุมมอง" className="ml-auto flex rounded-lg bg-muted p-1">
          {VIEWS.map((v) => (
            <Link key={v.value} href={url({ view: v.value })} aria-current={v.value === view ? "true" : undefined} className={cn("flex h-9 items-center rounded-md px-3 text-sm sm:h-7", focus, v.value === view ? "bg-background font-medium shadow-xs" : "text-muted-foreground hover:text-foreground")}>{v.label}</Link>
          ))}
        </nav>
      </div>

      <details className="mb-4 rounded-xl border sm:hidden">
        <summary className={cn("flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-4 text-sm", focus)}>
          <SlidersHorizontal className="size-4 text-muted-foreground" aria-hidden /> ตัวกรอง
          {who.length + kinds.length > 0 && <span className="font-medium text-primary">({who.length + kinds.length})</span>}
        </summary>
        <div className="space-y-3 border-t p-3">{chips}</div>
      </details>
      <div className="mb-4 hidden space-y-2 sm:block">{chips}</div>

      {overdue.length > 0 && (
        <details className="mb-4 rounded-xl border border-danger/30 bg-danger/8">
          <summary className={cn("flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-4 text-sm font-medium text-danger", focus)}>
            <AlertTriangle className="size-4 shrink-0" aria-hidden /> เลยกำหนด {overdue.length} รายการ <span className="ml-auto text-xs font-normal">กดเพื่อดู</span>
          </summary>
          <ul className="max-h-96 overflow-y-auto border-t border-danger/20 bg-card px-4 py-2">
            {overdue.map((i) => <li key={i.key}><ItemLine item={i} showDate showOwner={mgmt} /></li>)}
          </ul>
        </details>
      )}

      <CalendarBoard key={url()} view={view} day={isoDay(day)} days={daysOf(range).map(isoDay)} today={isoDay(today)} items={items} opts={opts} addFor={addFor} showOwner={mgmt} query={filters(who, kinds)} />
    </>
  );
}
