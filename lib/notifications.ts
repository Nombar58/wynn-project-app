import "server-only";
import { prisma } from "@/lib/db";
import { cashInstallments } from "@/lib/queries/installments";
import { num } from "@/lib/domain/money";
import { evaluateRules } from "@/lib/domain/notify-rules";

const THROTTLE_MS = 60 * 60 * 1000;
const KEY = "notifications:lastRun";

export function startOfTodayUtc(now = new Date()): Date {
  // Business runs in Thailand (UTC+7): "today" is the Bangkok calendar day.
  const bkk = new Date(now.getTime() + 7 * 3600_000);
  return new Date(Date.UTC(bkk.getUTCFullYear(), bkk.getUTCMonth(), bkk.getUTCDate()));
}

export async function generateNotifications(today = startOfTodayUtc()): Promise<number> {
  const year = today.getUTCFullYear();
  const [jobs, installments, quotes, issues, companies, sales, users] = await Promise.all([
    prisma.job.findMany({
      where: { dueDate: { not: null }, status: { notIn: ["DELIVERED", "BILLED", "PAID", "CANCELLED"] } },
      select: { id: true, ownerId: true, title: true, dueDate: true, status: true },
    }),
    prisma.billingInstallment.findMany({
      where: { status: { not: "PAID" }, dueDate: { not: null }, ...cashInstallments },
      select: { id: true, jobId: true, label: true, dueDate: true, status: true, job: { select: { ownerId: true, title: true } } },
    }),
    prisma.quotation.findMany({
      where: { status: "OPEN", expectedClose: { not: null } },
      select: { id: true, ownerId: true, title: true, expectedClose: true, status: true },
    }),
    prisma.issue.findMany({
      where: { resolved: false, dueDate: { not: null } },
      select: { id: true, ownerId: true, topic: true, dueDate: true, resolved: true },
    }),
    prisma.company.findMany({ include: { targets: { where: { year, month: null } } } }),
    prisma.job.groupBy({
      by: ["companyId"],
      where: { status: { not: "CANCELLED" }, poDate: { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) } },
      _sum: { value: true },
    }),
    prisma.user.findMany({ where: { active: true }, select: { id: true, role: true, mutedTypes: true } }),
  ]);

  const drafts = evaluateRules({
    today,
    jobs,
    installments: installments.map((i) => ({ id: i.id, jobId: i.jobId, ownerId: i.job.ownerId, label: i.label, jobTitle: i.job.title, dueDate: i.dueDate, status: i.status })),
    quotes,
    issues,
    companies: companies
      .filter((c) => c.targets.length)
      .map((c) => ({
        id: c.id,
        name: c.name,
        target: num(c.targets[0].amount),
        actual: num(sales.find((s) => s.companyId === c.id)?._sum.value),
      })),
  });

  const managers = users.filter((u) => u.role === "MANAGEMENT");
  const muted = new Map(users.map((u) => [u.id, u.mutedTypes.split(",")]));
  const rows = drafts.flatMap((d) => {
    const to = new Set<string>();
    if (d.ownerId) to.add(d.ownerId);
    if (d.alsoManagement) managers.forEach((m) => to.add(m.id));
    return [...to].filter((id) => !muted.get(id)?.includes(d.type)).map((userId) => ({
      userId,
      type: d.type,
      entityId: d.entityId,
      dayKey: d.dayKey,
      title: d.title,
      message: d.message.slice(0, 1000),
      link: d.link,
    }));
  });
  if (!rows.length) return 0;
  const res = await prisma.notification.createMany({ data: rows, skipDuplicates: true });
  return res.count;
}

/** Runs the generator at most once an hour; called from the app layout. */
export async function maybeGenerateNotifications(): Promise<void> {
  const now = Date.now();
  const last = await prisma.appState.findUnique({ where: { key: KEY } });
  if (last && now - Number(last.value) < THROTTLE_MS) return;
  await prisma.appState.upsert({ where: { key: KEY }, create: { key: KEY, value: String(now) }, update: { value: String(now) } });
  try {
    await generateNotifications();
  } catch (e) {
    console.error("notification generation failed", e);
  }
}
