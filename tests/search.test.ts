import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { prisma } from "@/lib/db";
import { globalSearch } from "@/lib/search/service";
import type { Viewer } from "@/lib/scope-core";

let pt: Viewer, mgr: Viewer;
const asViewer = (r: { id: string; role: Viewer["role"]; name: string; initials: string }): Viewer => ({ id: r.id, role: r.role, name: r.name, initials: r.initials });

describe("globalSearch", () => {
  beforeAll(async () => {
    pt = asViewer(await prisma.user.findUniqueOrThrow({ where: { initials: "PT" } }));
    mgr = asViewer(await prisma.user.findUniqueOrThrow({ where: { initials: "MGR" } }));
  });
  afterAll(() => prisma.$disconnect());

  it("ignores queries shorter than 2 characters", async () => {
    expect(await globalSearch(mgr, " a ")).toEqual([]);
  });

  it("management finds another engineer's job; that engineer's peers do not", async () => {
    const other = await prisma.job.findFirstOrThrow({ where: { ownerId: { not: pt.id, notIn: [] }, NOT: { ownerId: null }, poNumber: { not: "" } } });
    const mine = (await globalSearch(mgr, other.poNumber)).filter((h) => h.group === "jobs").map((h) => h.id);
    expect(mine).toContain(other.id);
    const theirs = (await globalSearch(pt, other.poNumber)).filter((h) => h.group === "jobs").map((h) => h.id);
    expect(theirs).not.toContain(other.id);
  });

  it("a sale engineer finds their own job and only scoped customers, never people", async () => {
    const own = await prisma.job.findFirstOrThrow({ where: { ownerId: pt.id }, include: { customer: true } });
    const hits = await globalSearch(pt, own.customer.name);
    expect(hits.some((h) => h.group === "jobs" && h.id === own.id)).toBe(true);
    expect(hits.some((h) => h.group === "customers" && h.id === own.customerId)).toBe(true);
    expect(hits.some((h) => h.group === "people")).toBe(false);
    const hidden = await prisma.customer.findMany({ where: { jobs: { none: { ownerId: pt.id } }, quotations: { none: { ownerId: pt.id } } }, select: { id: true } });
    const hiddenIds = new Set(hidden.map((c) => c.id));
    expect(hits.filter((h) => h.group === "customers").every((h) => !hiddenIds.has(h.id))).toBe(true);
  });

  it("management can find engineers", async () => {
    expect((await globalSearch(mgr, "PT")).some((h) => h.group === "people" && h.id === pt.id)).toBe(true);
  });
});
