import type { JobStatus, Prisma } from "@prisma/client";

/** Where-clause for the product/service filter; NONE = not classified yet. */
export function jobTypeWhere(type: string | undefined): Prisma.JobWhereInput {
  if (type === "NONE") return { type: null };
  return type === "PRODUCT" || type === "SERVICE" ? { type } : {};
}

/** Where-clause for the product-group filter; NONE = product jobs without a group. */
export function productGroupWhere(group: string | undefined): Prisma.JobWhereInput {
  if (!group) return {};
  return group === "NONE" ? { type: "PRODUCT", productGroupId: null } : { productGroupId: group };
}

const OPEN: JobStatus[] = ["NEW", "IN_PROGRESS"];

/**
 * Where-clause for the jobs list status filter. "ล่าช้า" (OVERDUE) is derived:
 * an open job past its due date. Filtering by NEW or IN_PROGRESS therefore
 * excludes overdue jobs so a job never shows up under two exclusive filters.
 */
export function jobStatusWhere(status: string | undefined, today: Date): Prisma.JobWhereInput {
  if (!status) return {};
  if (status === "OVERDUE") return { status: { in: OPEN }, dueDate: { lt: today } };
  if (status === "DUE_SOON") return { status: { in: OPEN }, dueDate: { gte: today, lte: new Date(today.getTime() + 14 * 86_400_000) } };
  if (status === "OPEN") return { status: { in: OPEN } };
  if (status === "NEW" || status === "IN_PROGRESS")
    return { status, OR: [{ dueDate: null }, { dueDate: { gte: today } }] };
  return { status: status as JobStatus };
}
