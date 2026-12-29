import type { Role } from "@prisma/client";

export type Viewer = { id: string; role: Role; name: string; initials: string };

export class AccessDenied extends Error {
  constructor() {
    super("Not found");
  }
}

export const isManagement = (v: Viewer) => v.role === "MANAGEMENT";

/** Whose data to show: null = everyone (Management only). Sale Eng. are always pinned to themselves. */
export function resolveSubject(viewer: Viewer, asUserId?: string | null): string | null {
  if (!isManagement(viewer)) return viewer.id;
  return asUserId || null;
}

export function ownerWhere(subject: string | null): { ownerId?: string } {
  return subject ? { ownerId: subject } : {};
}

export function canAccess(viewer: Viewer, ownerId: string | null | undefined): boolean {
  return isManagement(viewer) || (!!ownerId && ownerId === viewer.id);
}

export function assertCanAccess(viewer: Viewer, ownerId: string | null | undefined): void {
  if (!canAccess(viewer, ownerId)) throw new AccessDenied();
}

export function assertManagement(viewer: Viewer): void {
  if (!isManagement(viewer)) throw new AccessDenied();
}

/** Customers a subject may see: ones they have a job, quotation or issue with, or added themselves. */
export function customerWhere(subject: string | null) {
  return subject ? { OR: [{ jobs: { some: { ownerId: subject } } }, { quotations: { some: { ownerId: subject } } }, { issues: { some: { ownerId: subject } } }, { createdById: subject }] } : {};
}

/** Issues a subject may see: their own plus group-wide (unowned, no company) items from the meeting. */
export function issueWhere(subject: string | null) {
  return subject ? { OR: [{ ownerId: subject }, { ownerId: null, companyId: null }] } : {};
}
