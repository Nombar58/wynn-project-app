import { afterAll, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { prisma } from "@/lib/db";
import { getDashboard } from "@/lib/queries/dashboard";

afterAll(() => prisma.$disconnect());

it("best sellers cover only the viewed engineer's own product jobs", async () => {
  const pt = await prisma.user.findUniqueOrThrow({ where: { initials: "PT" } });
  const today = new Date(Date.UTC(2026, 11, 29));
  const [all, mine] = await Promise.all([getDashboard(null, 2026, today), getDashboard(pt.id, 2026, today)]);
  const own = await prisma.job.findMany({
    where: { ownerId: pt.id, type: "PRODUCT", status: { not: "CANCELLED" }, poDate: { gte: new Date("2026-01-01"), lt: new Date("2027-01-01") } },
  });
  const jobs = (d: typeof all) => d.products.reduce((a, p) => a + p.jobs, 0);
  const sales = (d: typeof all) => d.products.reduce((a, p) => a + p.sales, 0);
  expect(jobs(mine)).toBe(own.length);
  expect(sales(mine)).toBeCloseTo(own.reduce((a, j) => a + Number(j.value), 0), 2);
  expect(jobs(mine)).toBeLessThan(jobs(all));
});
