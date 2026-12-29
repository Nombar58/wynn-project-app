import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { prisma } from "@/lib/db";
import { jobStatusWhere } from "@/lib/jobs/filters";
import { generateNotifications } from "@/lib/notifications";
import { getTeamWorkload, getWorkload } from "@/lib/queries/workload";
import { saveMutedTypes, updateOwnProfile } from "@/lib/profile/service";
import { saveUser } from "@/lib/settings/service";
import type { Viewer } from "@/lib/scope-core";

const EMAIL = "zz-profile@wynn.local";
const today = new Date("2026-12-29T00:00:00Z");
let me: Viewer, mgr: Viewer, pt: Viewer;

describe("profile", () => {
  beforeAll(async () => {
    const u = async (ini: string) => (await prisma.user.findUniqueOrThrow({ where: { initials: ini } })) as Viewer;
    [mgr, pt] = await Promise.all([u("MGR"), u("PT")]);
    me = (await saveUser(mgr, { name: "ZZ Profile", initials: "ZZP", email: EMAIL, role: "SALE_ENGINEER", active: true })) as Viewer;
  });
  afterAll(async () => {
    await prisma.job.deleteMany({ where: { title: "ZZ-PROFILE" } });
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    await prisma.$disconnect();
  });

  it("changes only the person's own contact details", async () => {
    await updateOwnProfile(me, { name: " New Name ", position: "วิศวกร", phone: "081", lineId: "zz", role: "MANAGEMENT", email: "x@x.co", initials: "XX", id: pt.id } as never);
    expect(await prisma.user.findUnique({ where: { id: me.id } })).toMatchObject({ name: "New Name", position: "วิศวกร", phone: "081", lineId: "zz", role: "SALE_ENGINEER", email: EMAIL, initials: "ZZP" });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: pt.id } })).name).toBe(pt.name);
    await expect(updateOwnProfile(me, { name: " " })).rejects.toThrow();
  });

  it("stops the notification types a person turned off", async () => {
    const company = await prisma.company.findFirstOrThrow(), customer = await prisma.customer.findFirstOrThrow();
    const job = await prisma.job.create({ data: { title: "ZZ-PROFILE", companyId: company.id, customerId: customer.id, ownerId: me.id, value: 1, dueDate: new Date("2026-12-01T00:00:00Z") } });
    const count = () => prisma.notification.count({ where: { userId: me.id, entityId: job.id } });
    await saveMutedTypes(me, ["JOB_DUE_SOON"]); // wants only this one
    await generateNotifications(today);
    expect(await count()).toBe(0);
    await saveMutedTypes(me, ["JOB_OVERDUE"]);
    await generateNotifications(today);
    expect(await count()).toBe(1);
    await prisma.notification.deleteMany({ where: { entityId: job.id } });
  });

  it("counts the same jobs as the filtered jobs page", async () => {
    const w = await getWorkload(pt.id, today);
    const n = (s: string) => prisma.job.count({ where: { AND: [{ ownerId: pt.id }, jobStatusWhere(s, today)] } });
    expect([w.open, w.overdue, w.dueSoon]).toEqual([await n("OPEN"), await n("OVERDUE"), await n("DUE_SOON")]);
    expect(w.jobs.length).toBe(Math.min(6, w.open));
    const team = await getTeamWorkload(today);
    expect(team.people.find((p) => p.initials === "PT")).toMatchObject({ open: w.open, overdue: w.overdue });
  });
});
