import type { Prisma } from "@prisma/client";
import type { Dir, Sort } from "@/lib/domain/sort";

/** Sortable columns of the jobs list, with the direction the first click gives. */
export const JOB_SORT = { po: "desc", title: "asc", customer: "asc", value: "desc", progress: "desc", due: "asc", status: "asc", owner: "asc" } as const satisfies Record<string, Dir>;
export type JobSortKey = keyof typeof JOB_SORT;

export function jobOrderBy({ col, dir }: Sort<JobSortKey>): Prisma.JobOrderByWithRelationInput[] {
  const by: Record<JobSortKey, Prisma.JobOrderByWithRelationInput> = {
    po: { poDate: { sort: dir, nulls: "last" } },
    title: { title: dir },
    customer: { customer: { name: dir } },
    value: { value: dir },
    progress: { progress: dir },
    due: { dueDate: { sort: dir, nulls: "last" } },
    status: { status: dir },
    owner: { owner: { initials: dir } },
  };
  // the id settles ties, so a job never repeats or goes missing between pages
  return [by[col], { createdAt: "desc" }, { id: "asc" }];
}

export const JOB_TABS = [
  { status: "", label: "ทั้งหมด" },
  { status: "OPEN", label: "ยังไม่ปิด" },
  { status: "OVERDUE", label: "ล่าช้า" },
  { status: "DUE_SOON", label: "ส่งใน 14 วัน" },
] as const;
