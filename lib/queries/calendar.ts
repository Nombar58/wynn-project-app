import "server-only";
import { isoDay } from "@/lib/calendar/range";
import type { CalendarItem, Kind } from "@/lib/calendar/kinds";
import { prisma } from "@/lib/db";
import { canAccess, isManagement, type Viewer } from "@/lib/scope-core";

type Query = {
  from?: Date; // leave out for "everything before `to`"
  to: Date;
  today: Date;
  who?: string[]; // Management only; empty = everyone
  kinds?: Kind[]; // empty = all
};

/** Activities plus every open due date in [from, to). Sale Engineers always get their own only. */
export async function getCalendar(viewer: Viewer, { from, to, today, who, kinds }: Query): Promise<CalendarItem[]> {
  const people = isManagement(viewer) ? (who ?? []) : [viewer.id];
  const own = people.length ? { ownerId: { in: people } } : {};
  const between = { gte: from, lt: to };
  const load = <T>(kind: Kind, q: () => Promise<T[]>): Promise<T[]> => (!kinds?.length || kinds.includes(kind) ? q() : Promise.resolve([]));
  const owner = { select: { initials: true } };
  const customer = { select: { name: true } };
  const job = { select: { id: true, title: true, ownerId: true, owner } };

  const [activities, jobs, milestones, bills, quotes, issues] = await Promise.all([
    load("ACTIVITY", () =>
      prisma.activity.findMany({
        where: { ...own, date: { lt: to }, ...(from ? { OR: [{ date: { gte: from } }, { endDate: { gte: from } }] } : {}) },
        include: { owner, customer, job },
      }),
    ),
    load("JOB", () => prisma.job.findMany({ where: { ...own, dueDate: between, status: { in: ["NEW", "IN_PROGRESS"] } }, include: { owner, customer } })),
    load("MILESTONE", () => prisma.milestone.findMany({ where: { done: false, plannedDate: between, job: { ...own, status: { not: "CANCELLED" } } }, include: { job } })),
    load("BILLING", () => prisma.billingInstallment.findMany({ where: { status: { not: "PAID" }, dueDate: between, job: { ...own, status: { not: "CANCELLED" } } }, include: { job } })),
    load("QUOTE", () => prisma.quotation.findMany({ where: { ...own, status: "OPEN", expectedClose: between }, include: { owner, customer } })),
    load("ISSUE", () => prisma.issue.findMany({ where: { ...own, resolved: false, dueDate: between }, include: { owner, customer } })),
  ]);

  const due = (kind: Kind, id: string, date: Date, title: string, sub: string | undefined, o: { ownerId: string | null; owner: { initials: string } | null }, href: string): CalendarItem => ({
    key: `${kind}:${id}`, kind, title, sub: sub ?? "", date: isoDay(date), endDate: isoDay(date), time: "", ownerId: o.ownerId, owner: o.owner?.initials ?? "", late: date < today, done: false, href, activity: null,
  });

  const items: CalendarItem[] = [
    ...activities.map((a): CalendarItem => {
      const jobTitle = a.job && canAccess(viewer, a.job.ownerId) ? a.job.title : null;
      return {
        key: `ACTIVITY:${a.id}`,
        kind: "ACTIVITY",
        title: a.title,
        sub: [a.customer?.name, jobTitle].filter(Boolean).join(" · "),
        date: isoDay(a.date),
        endDate: isoDay(a.endDate ?? a.date),
        time: a.startTime ? `${a.startTime}${a.endTime ? `–${a.endTime}` : ""}` : "",
        ownerId: a.ownerId,
        owner: a.owner.initials,
        late: false,
        done: a.done,
        href: null,
        activity: {
          id: a.id, ownerId: a.ownerId, title: a.title, type: a.type, date: isoDay(a.date), endDate: a.endDate ? isoDay(a.endDate) : "", startTime: a.startTime ?? "", endTime: a.endTime ?? "",
          jobId: a.jobId ?? "none", customerId: a.customerId ?? "none", note: a.note, done: a.done,
        },
      };
    }),
    ...jobs.map((j) => due("JOB", j.id, j.dueDate!, j.title, j.customer.name, j, `/jobs/${j.id}`)),
    ...milestones.map((m) => due("MILESTONE", m.id, m.plannedDate!, m.name, m.job.title, m.job, `/jobs/${m.job.id}?tab=timeline`)),
    ...bills.map((b) => due("BILLING", b.id, b.dueDate!, b.label, b.job.title, b.job, `/jobs/${b.job.id}?tab=billing`)),
    ...quotes.map((q) => due("QUOTE", q.id, q.expectedClose!, q.title, q.customer.name, q, `/quotations?open=${q.id}`)),
    ...issues.map((i) => due("ISSUE", i.id, i.dueDate!, i.topic, i.customer?.name, i, "/issues")),
  ];
  // Stable sort: all-day entries first, then by time.
  return items.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
}
