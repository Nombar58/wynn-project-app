import "server-only";
import { prisma } from "@/lib/db";
import { num } from "@/lib/domain/money";
import { jobStatusWhere } from "@/lib/jobs/filters";

/** What one person has on their plate. Counts use the jobs page's own filters, so each links to a matching list. */
export async function getWorkload(userId: string, today: Date) {
  const year = today.getUTCFullYear();
  const jobs = (s: string) => ({ AND: [{ ownerId: userId }, jobStatusWhere(s, today)] });
  const [open, overdue, dueSoon, quotes, list, sales] = await Promise.all([
    prisma.job.count({ where: jobs("OPEN") }),
    prisma.job.count({ where: jobs("OVERDUE") }),
    prisma.job.count({ where: jobs("DUE_SOON") }),
    prisma.quotation.count({ where: { ownerId: userId, status: "OPEN" } }),
    prisma.job.findMany({
      where: jobs("OPEN"),
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
      take: 6,
      select: { id: true, title: true, progress: true, status: true, dueDate: true, customer: { select: { name: true } } },
    }),
    prisma.job.aggregate({
      where: { ownerId: userId, status: { not: "CANCELLED" }, poDate: { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) } },
      _sum: { value: true },
    }),
  ]);
  return { year, open, overdue, dueSoon, quotes, jobs: list, sales: num(sales._sum.value) };
}

/** Open and overdue jobs per engineer, for Management. */
export async function getTeamWorkload(today: Date) {
  const [people, jobs] = await Promise.all([
    prisma.user.findMany({ where: { role: "SALE_ENGINEER", active: true }, orderBy: { initials: "asc" }, select: { id: true, name: true, initials: true } }),
    prisma.job.findMany({ where: jobStatusWhere("OPEN", today), select: { ownerId: true, dueDate: true } }),
  ]);
  const count = (own: typeof jobs) => ({ open: own.length, overdue: own.filter((j) => j.dueDate && j.dueDate < today).length });
  return {
    ...count(jobs),
    people: people.map((p) => ({ ...p, ...count(jobs.filter((j) => j.ownerId === p.id)) })),
    unassigned: jobs.filter((j) => !j.ownerId).length,
  };
}
