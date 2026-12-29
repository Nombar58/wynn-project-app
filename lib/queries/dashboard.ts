import "server-only";
import { prisma } from "@/lib/db";
import { cashInstallments } from "@/lib/queries/installments";
import { num } from "@/lib/domain/money";
import { achievementStatus, monthKey, prorated, summarizeByType, summarizeProducts, type AchievementStatus } from "@/lib/domain/metrics";
import { ownerWhere } from "@/lib/scope-core";

const DAY = 86_400_000;

export type DashboardData = Awaited<ReturnType<typeof getDashboard>>;

export async function getDashboard(subject: string | null, year: number, today: Date) {
  const own = ownerWhere(subject);
  const yStart = new Date(Date.UTC(year, 0, 1));
  const yEnd = new Date(Date.UTC(year + 1, 0, 1));
  const in30 = new Date(today.getTime() + 30 * DAY);

  const [companies, jobsYear, openJobs, quotes, installments, engineers] = await Promise.all([
    prisma.company.findMany({ orderBy: { code: "asc" }, include: { targets: { where: { year, month: null } } } }),
    prisma.job.findMany({
      where: { ...own, status: { not: "CANCELLED" }, poDate: { gte: yStart, lt: yEnd } },
      select: { id: true, companyId: true, ownerId: true, value: true, cost: true, poDate: true, type: true, productGroup: true },
    }),
    prisma.job.findMany({
      where: { ...own, status: { in: ["NEW", "IN_PROGRESS"] } },
      include: { customer: { select: { name: true } }, company: { select: { code: true } }, owner: { select: { initials: true } } },
      orderBy: [{ dueDate: "asc" }],
    }),
    prisma.quotation.findMany({
      where: { ...own, status: "OPEN" },
      include: { customer: { select: { name: true } }, owner: { select: { initials: true } } },
      orderBy: { value: "desc" },
    }),
    prisma.billingInstallment.findMany({
      where: { status: { not: "PAID" }, job: own, ...cashInstallments },
      select: { amount: true, dueDate: true },
    }),
    subject
      ? Promise.resolve([])
      : prisma.user.findMany({ where: { role: "SALE_ENGINEER", active: true }, orderBy: { initials: "asc" }, select: { id: true, name: true, initials: true } }),
  ]);

  const sales = jobsYear.reduce((a, j) => a + num(j.value), 0);
  const withCost = jobsYear.filter((j) => j.cost != null);
  const costValue = withCost.reduce((a, j) => a + num(j.value), 0);
  const marginPct = costValue > 0 ? withCost.reduce((a, j) => a + num(j.value) - num(j.cost), 0) / costValue : null;
  const target = subject ? null : companies.reduce((a, c) => a + num(c.targets[0]?.amount), 0);
  const proratedTarget = target != null ? prorated(target, today, year) : null;

  const byCompany = companies.map((c) => {
    const actual = jobsYear.filter((j) => j.companyId === c.id).reduce((a, j) => a + num(j.value), 0);
    const t = num(c.targets[0]?.amount);
    const status: AchievementStatus | null = t > 0 ? achievementStatus(actual, prorated(t, today, year)) : null;
    return { id: c.id, code: c.code, name: c.name, target: t, actual, gap: t - actual, pct: t > 0 ? actual / t : null, status };
  });

  const months = Array.from({ length: 12 }, (_, m) => `${year}-${String(m + 1).padStart(2, "0")}`);
  const monthlyTarget = target ? target / 12 : null;
  const monthly = months.map((m) => ({
    month: m,
    sales: jobsYear.filter((j) => j.poDate && monthKey(j.poDate) === m).reduce((a, j) => a + num(j.value), 0),
    target: monthlyTarget,
  }));

  const overdue = openJobs.filter((j) => j.dueDate && j.dueDate < today);
  const weighted = quotes.reduce((a, q) => a + (num(q.value) * q.probability) / 100, 0);
  const pipeline = quotes.reduce((a, q) => a + num(q.value), 0);
  const cashNext30 = installments.filter((i) => i.dueDate && i.dueDate >= today && i.dueDate <= in30).reduce((a, i) => a + num(i.amount), 0);
  const cashOverdue = installments.filter((i) => i.dueDate && i.dueDate < today).reduce((a, i) => a + num(i.amount), 0);

  const byEngineer = engineers.map((e) => {
    const js = jobsYear.filter((j) => j.ownerId === e.id);
    const open = openJobs.filter((j) => j.ownerId === e.id);
    return {
      ...e,
      sales: js.reduce((a, j) => a + num(j.value), 0),
      jobs: js.length,
      openJobs: open.length,
      overdue: open.filter((j) => j.dueDate && j.dueDate < today).length,
      pipeline: quotes.filter((q) => q.ownerId === e.id).reduce((a, q) => a + (num(q.value) * q.probability) / 100, 0),
    };
  });

  const unassigned = subject ? 0 : await prisma.job.count({ where: { ownerId: null, status: { in: ["NEW", "IN_PROGRESS", "DELIVERED", "BILLED"] } } });

  return {
    year,
    kpis: {
      sales,
      target,
      proratedTarget,
      achievementPct: target ? sales / target : null,
      jobsCount: jobsYear.length,
      openJobs: openJobs.length,
      overdueJobs: overdue.length,
      marginPct,
      marginCoverage: jobsYear.length ? withCost.length / jobsYear.length : 0,
      weightedPipeline: weighted,
      pipeline,
      openQuotes: quotes.length,
      cashNext30,
      cashOverdue,
      unassigned,
    },
    byCompany,
    products: summarizeProducts(jobsYear.map((j) => ({ type: j.type, value: num(j.value), group: j.productGroup }))),
    byType: summarizeByType(jobsYear.map((j) => ({ type: j.type, value: num(j.value), cost: j.cost == null ? null : num(j.cost) }))),
    monthly,
    byEngineer: byEngineer.sort((a, b) => b.sales - a.sales),
    dueSoon: openJobs
      .filter((j) => j.dueDate && j.dueDate.getTime() <= today.getTime() + 14 * DAY)
      .slice(0, 8)
      .map((j) => ({
        id: j.id,
        title: j.title,
        customer: j.customer.name,
        company: j.company.code,
        owner: j.owner?.initials ?? null,
        dueDate: j.dueDate!,
        late: j.dueDate! < today,
        value: num(j.value),
        progress: j.progress,
        urgent: j.urgent,
      })),
    topQuotes: quotes.slice(0, 6).map((q) => ({
      id: q.id,
      title: q.title,
      customer: q.customer.name,
      owner: q.owner?.initials ?? null,
      value: num(q.value),
      probability: q.probability,
      expectedClose: q.expectedClose,
    })),
  };
}
