import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { prisma } from "@/lib/db";
import { changePassword, deleteProductGroup, saveProductGroup, saveTarget, saveUser } from "@/lib/settings/service";
import type { Viewer } from "@/lib/scope-core";

let pt: Viewer, mgr: Viewer, companyId: string;

describe("settings service", () => {
  beforeAll(async () => {
    const u = async (ini: string) => {
      const r = await prisma.user.findUniqueOrThrow({ where: { initials: ini } });
      return { id: r.id, role: r.role, name: r.name, initials: r.initials } as Viewer;
    };
    [pt, mgr] = await Promise.all([u("PT"), u("MGR")]);
    companyId = (await prisma.company.findUniqueOrThrow({ where: { code: "SCC" } })).id;
  });
  afterAll(async () => {
    await prisma.productGroup.deleteMany({ where: { name: { startsWith: "ZZ-TEST" } } });
    await prisma.target.deleteMany({ where: { year: 2099 } });
    await prisma.user.deleteMany({ where: { email: "zz-test@wynn.local" } });
    await prisma.$disconnect();
  });

  it("only management can change targets or users", async () => {
    await expect(saveTarget(pt, { companyId, year: 2099, amount: 1 })).rejects.toThrow();
    await expect(saveUser(pt, { name: "x", initials: "ZZ", email: "zz-test@wynn.local", role: "MANAGEMENT", active: true })).rejects.toThrow();
  });

  it("management upserts a yearly target", async () => {
    await saveTarget(mgr, { companyId, year: 2099, amount: 5_000_000 });
    await saveTarget(mgr, { companyId, year: 2099, amount: 6_000_000 });
    const t = await prisma.target.findMany({ where: { companyId, year: 2099 } });
    expect(t).toHaveLength(1);
    expect(Number(t[0].amount)).toBe(6_000_000);
  });

  it("manages product groups: management only, unique, and only empty groups can go", async () => {
    await expect(saveProductGroup(pt, { name: "ZZ-TEST" })).rejects.toThrow();
    const g = (await saveProductGroup(mgr, { name: "ZZ-TEST" }))!;
    await expect(saveProductGroup(mgr, { name: "ZZ-TEST" })).rejects.toThrow("มีกลุ่มชื่อนี้อยู่แล้ว");
    await saveProductGroup(mgr, { name: "ZZ-TEST 2" }, g.id);
    await expect(deleteProductGroup(pt, g.id)).rejects.toThrow();
    await deleteProductGroup(mgr, g.id);
    expect(await prisma.productGroup.findUnique({ where: { id: g.id } })).toBeNull();
    await expect(saveProductGroup(mgr, { name: "ZZ-TEST 3" }, "pg_other")).rejects.toThrow();
    await expect(deleteProductGroup(mgr, "pg_other")).rejects.toThrow();
    await expect(deleteProductGroup(mgr, "pg_beef_tallow")).rejects.toThrow();
  });

  it("rejects a wrong current password and short new ones", async () => {
    await expect(changePassword(pt, "wrong", "newpassword1")).rejects.toThrow();
    await expect(changePassword(pt, "changeme123", "short")).rejects.toThrow();
  });
});
