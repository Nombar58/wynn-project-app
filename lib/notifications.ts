import "server-only";
import { prisma } from "@/lib/db";
import { cashInstallments } from "@/lib/queries/installments";
import { num } from "@/lib/domain/money";
import { evaluateRules, type Draft } from "@/lib/domain/notify-rules";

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
  await refreshWording(drafts);
  if (!rows.length) return 0;
  const res = await prisma.notification.createMany({ data: rows, skipDuplicates: true });
  return res.count;
}

/** Rows are created once per due date, so "ล่าช้า 3 วัน" would stay at 3: rewrite the ones whose text has moved on. */
async function refreshWording(drafts: Draft[]) {
  const key = (n: { type: string; entityId: string; dayKey: string }) => `${n.type}|${n.entityId}|${n.dayKey}`;
  const want = new Map(drafts.map((d) => [key(d), { title: d.title, message: d.message.slice(0, 1000), link: d.link }]));
  const stored = await prisma.notification.findMany({
    where: { entityId: { in: [...new Set(drafts.map((d) => d.entityId))] } },
    select: { id: true, type: true, entityId: true, dayKey: true, title: true, message: true, link: true },
  });
  const stale = new Map<string, string[]>();
  for (const n of stored) {
    const w = want.get(key(n));
    if (w && (w.title !== n.title || w.message !== n.message || w.link !== n.link)) stale.set(key(n), [...(stale.get(key(n)) ?? []), n.id]);
  }
  await prisma.$transaction([...stale].map(([k, ids]) => prisma.notification.updateMany({ where: { id: { in: ids } }, data: want.get(k)! })));
}

/** Runs the generator at most once an hour, and again as soon as the day changes in Thailand; called from the app layout. */
export async function maybeGenerateNotifications(): Promise<void> {
  const now = Date.now();
  const last = await prisma.appState.findUnique({ where: { key: KEY } });
  const midnight = startOfTodayUtc().getTime() - 7 * 3600_000;
  if (last && now - Number(last.value) < THROTTLE_MS && Number(last.value) >= midnight) return;
  await prisma.appState.upsert({ where: { key: KEY }, create: { key: KEY, value: String(now) }, update: { value: String(now) } });
  try {
    await generateNotifications();
  } catch (e) {
    console.error("notification generation failed", e);
  }
}
