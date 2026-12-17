import "server-only";
import { prisma } from "@/lib/db";
import { formatThb, num } from "@/lib/domain/money";
import { JOB_STATUS, QUOTE_STATUS, fmtDate } from "@/lib/format";
import { isManagement, issueWhere, ownerWhere, type Viewer } from "@/lib/scope-core";

export type SearchGroup = "jobs" | "customers" | "quotations" | "issues" | "people";
export type SearchHit = { group: SearchGroup; id: string; title: string; subtitle: string; href: string };

const LIMIT = 6;

/**
 * Global search across jobs, customers, quotations, issues (and engineers for Management),
 * scoped exactly like the list pages: a Sale Eng. only finds what they own / may see.
 */
export async function globalSearch(viewer: Viewer, raw: string): Promise<SearchHit[]> {
  const q = raw.trim().slice(0, 100);
  if (q.length < 2) return [];
  const mgmt = isManagement(viewer);
  const subject = mgmt ? null : viewer.id;
  const own = ownerWhere(subject);
  const has = { contains: q };

  const [jobs, customers, quotes, issues, people] = await Promise.all([
    prisma.job.findMany({
      where: { ...own, OR: [{ title: has }, { poNumber: has }, { statusNote: has }, { customer: { name: has } }] },
      include: { customer: { select: { name: true } }, company: { select: { code: true } } },
      orderBy: { poDate: { sort: "desc", nulls: "last" } },
      take: LIMIT,
    }),
    prisma.customer.findMany({
      where: {
        AND: [
          { OR: [{ name: has }, { contactName: has }, { taxId: has }, { phone: has }, { email: has }, { industry: has }] },
          subject ? { OR: [{ jobs: { some: own } }, { quotations: { some: own } }] } : {},
        ],
      },
      orderBy: { name: "asc" },
      take: LIMIT,
    }),
    prisma.quotation.findMany({
      where: { ...own, OR: [{ title: has }, { quoteNumber: has }, { note: has }, { customer: { name: has } }] },
      include: { customer: { select: { name: true } }, company: { select: { code: true } } },
      orderBy: { quoteDate: { sort: "desc", nulls: "last" } },
      take: LIMIT,
    }),
    prisma.issue.findMany({
      where: { AND: [issueWhere(subject), { OR: [{ topic: has }, { problem: has }, { solution: has }] }] },
      orderBy: [{ resolved: "asc" }, { createdAt: "desc" }],
      take: LIMIT,
    }),
    mgmt
      ? prisma.user.findMany({ where: { role: "SALE_ENGINEER", OR: [{ name: has }, { initials: has }, { email: has }] }, orderBy: { initials: "asc" }, take: LIMIT })
      : Promise.resolve([]),
  ]);

  return [
    ...jobs.map((j) => ({
      group: "jobs" as const,
      id: j.id,
      title: j.title,
      subtitle: `${j.company.code} · ${j.poNumber || "ไม่มีเลข PO"} · ${j.customer.name} · ${JOB_STATUS[j.status].label}`,
      href: `/jobs/${j.id}`,
    })),
    ...customers.map((c) => ({
      group: "customers" as const,
      id: c.id,
      title: c.name,
      subtitle: [c.industry, c.contactName, c.phone].filter(Boolean).join(" · ") || "ลูกค้า",
      href: `/customers/${c.id}`,
    })),
    ...quotes.map((x) => ({
      group: "quotations" as const,
      id: x.id,
      title: x.title,
      subtitle: `${x.company.code} · ${x.quoteNumber || "ไม่มีเลขที่"} · ${x.customer.name} · ${formatThb(num(x.value), { compact: true })} · ${QUOTE_STATUS[x.status].label}`,
      href: `/quotations?open=${x.id}`,
    })),
    ...issues.map((i) => ({
      group: "issues" as const,
      id: i.id,
      title: i.topic,
      subtitle: `${i.resolved ? "ปิดแล้ว" : "ยังไม่ปิด"}${i.dueDate ? ` · กำหนด ${fmtDate(i.dueDate)}` : ""}`,
      href: `/issues?show=${i.resolved ? "done" : "open"}&q=${encodeURIComponent(q)}`,
    })),
    ...people.map((u) => ({
      group: "people" as const,
      id: u.id,
      title: `${u.initials} · ${u.name}`,
      subtitle: u.active ? "Sale Engineer · ดูแดชบอร์ด" : "Sale Engineer (ปิดใช้งาน)",
      href: `/?as=${u.id}`,
    })),
  ];
}
