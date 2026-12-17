import "server-only";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getViewer } from "@/lib/auth/session";
import { isManagement, resolveSubject } from "@/lib/scope-core";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const sp = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Viewer + whose data the page shows (`?as=` honoured for Management only). */
export async function pageScope(searchParams?: SearchParams) {
  const viewer = await getViewer();
  const params = searchParams ? await searchParams : {};
  const subject = resolveSubject(viewer, sp(params.as) || null);
  const mgmt = isManagement(viewer);
  const engineers = mgmt
    ? await prisma.user.findMany({ where: { role: "SALE_ENGINEER", active: true }, orderBy: { initials: "asc" }, select: { id: true, name: true, initials: true } })
    : [];
  let subjectUser: { id: string; name: string; initials: string } | null = subject
    ? engineers.find((e) => e.id === subject) ?? (subject === viewer.id ? viewer : null)
    : null;
  // Management asked for someone not in the active list: fall back to the DB (e.g. a deactivated engineer); unknown id → 404.
  if (subject && !subjectUser) {
    subjectUser = await prisma.user.findUnique({ where: { id: subject }, select: { id: true, name: true, initials: true } });
    if (!subjectUser) notFound();
  }
  return { viewer, subject, mgmt, engineers, subjectUser, params };
}
