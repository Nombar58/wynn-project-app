import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { prisma } from "@/lib/db";
import { generateNotifications } from "@/lib/notifications";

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
});
