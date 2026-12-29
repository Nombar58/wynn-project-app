import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { prisma } from "@/lib/db";
import { generateNotifications, startOfTodayUtc } from "@/lib/notifications";

describe("generateNotifications (DB)", () => {
  afterAll(() => prisma.$disconnect());
  it("is idempotent for the same day", async () => {
    const today = new Date("2026-12-17T00:00:00Z");
    await generateNotifications(today);
    const second = await generateNotifications(today);
    expect(second).toBe(0);
    const overdue = await prisma.notification.count({ where: { type: "JOB_OVERDUE" } });
    expect(overdue).toBeGreaterThan(0);
  });

  it("keeps the number of late days current without marking anything unread", async () => {
    await generateNotifications();
    const job = await prisma.job.findFirstOrThrow({ where: { status: { in: ["NEW", "IN_PROGRESS"] }, dueDate: { lt: startOfTodayUtc() } } });
    const where = { type: "JOB_OVERDUE", entityId: job.id, dayKey: job.dueDate!.toISOString().slice(0, 10) };
    const before = await prisma.notification.findFirstOrThrow({ where });
    await prisma.notification.update({ where: { id: before.id }, data: { title: "งานล่าช้า 1 วัน (เก่า)", read: true } });
    await generateNotifications();
    const after = await prisma.notification.findUniqueOrThrow({ where: { id: before.id } });
    await prisma.notification.update({ where: { id: before.id }, data: { read: before.read } });
    expect(after.title).toBe(before.title);
    expect(after.read).toBe(true);
  });
});
