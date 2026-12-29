import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { prisma } from "@/lib/db";
import { DuplicateCustomer, canSeeCustomer, deleteCustomer, saveCustomer } from "@/lib/customers/service";
import { getCustomerRows } from "@/lib/queries/customers";
import { globalSearch } from "@/lib/search/service";
import { saveIssue } from "@/lib/issues/service";
import { createJob } from "@/lib/jobs/service";
import type { Viewer } from "@/lib/scope-core";

let pt: Viewer, cs: Viewer, mgr: Viewer, ptCustomer: string;
const NAME = "zz-test customer";

describe("customer service", () => {
  beforeAll(async () => {
    const u = async (ini: string) => {
      const r = await prisma.user.findUniqueOrThrow({ where: { initials: ini } });
      return { id: r.id, role: r.role, name: r.name, initials: r.initials } as Viewer;
    };
    [pt, cs, mgr] = await Promise.all([u("PT"), u("CS"), u("MGR")]);
    ptCustomer = (await prisma.job.findFirstOrThrow({ where: { ownerId: pt.id } })).customerId;
  });
  afterAll(async () => {
    await prisma.customer.deleteMany({ where: { name: { startsWith: "zz-test" } } });
    await prisma.$disconnect();
  });

  it("scopes visibility to customers the engineer works with", async () => {
    expect(await canSeeCustomer(mgr, ptCustomer)).toBe(true);
    expect(await canSeeCustomer(pt, ptCustomer)).toBe(true);
    const csOnly = await prisma.customer.findFirst({ where: { jobs: { some: {}, none: { ownerId: pt.id } }, quotations: { none: { ownerId: pt.id } } } });
    if (csOnly) {
      expect(await canSeeCustomer(pt, csOnly.id)).toBe(false);
      await expect(saveCustomer(pt, { name: csOnly.name }, csOnly.id)).rejects.toThrow();
    }
  });

  it("creates, rejects duplicates and validates email", async () => {
    const c = await saveCustomer(cs, { name: NAME, phone: " 02-000 ", email: "" });
    expect(c.phone).toBe("02-000");
    expect(c.email).toBeNull();
    await expect(saveCustomer(mgr, { name: NAME })).rejects.toBeInstanceOf(DuplicateCustomer);
    await expect(saveCustomer(mgr, { name: "zz-test 2", email: "nope" })).rejects.toThrow();
  });

  it("shows a new customer to the engineer who added it, and to no other engineer", async () => {
    const c = await saveCustomer(cs, { name: "zz-test new lead" });
    expect(await canSeeCustomer(cs, c.id)).toBe(true);
    expect(await canSeeCustomer(pt, c.id)).toBe(false);
    expect((await getCustomerRows(cs.id, 2026)).some((r) => r.id === c.id)).toBe(true);
    expect((await getCustomerRows(pt.id, 2026)).some((r) => r.id === c.id)).toBe(false);
    expect((await globalSearch(cs, "zz-test new lead")).map((h) => h.id)).toEqual([c.id]);
    expect(await globalSearch(pt, "zz-test new lead")).toEqual([]);
    expect((await saveCustomer(cs, { name: "zz-test new lead", phone: "02" }, c.id)).phone).toBe("02");
    await saveCustomer(mgr, { name: "zz-test new lead" }, c.id);
    expect(await canSeeCustomer(cs, c.id)).toBe(true);
  });

  it("keeps customers typed into a job, quotation or issue visible to that engineer", async () => {
    const co = await prisma.company.findFirstOrThrow();
    const j = await createJob(cs, { companyId: co.id, customerName: "zz-test via job", ownerId: null, title: "zz-test", value: 1, status: "NEW", progress: 0, poDate: "", startDate: "", dueDate: "", cost: "" });
    await prisma.job.delete({ where: { id: j.id } });
    const i = await saveIssue(cs, { companyId: null, customerName: "zz-test via issue", ownerId: null, topic: "zz-test", dueDate: "" });
    const own = await prisma.customer.findUniqueOrThrow({ where: { name: "zz-test via job" } });
    const byIssue = await prisma.customer.findUniqueOrThrow({ where: { name: "zz-test via issue" } });
    await prisma.customer.update({ where: { id: byIssue.id }, data: { createdById: null } });
    expect([await canSeeCustomer(cs, own.id), await canSeeCustomer(cs, byIssue.id), await canSeeCustomer(pt, own.id)]).toEqual([true, true, false]);
    // a refused edit must not leave a customer behind
    await expect(saveIssue(pt, { companyId: null, customerName: "zz-test refused", ownerId: null, topic: "x", dueDate: "" }, i.id)).rejects.toThrow();
    expect(await prisma.customer.findUnique({ where: { name: "zz-test refused" } })).toBeNull();
    await prisma.issue.delete({ where: { id: i.id } });
  });

  it("only management deletes, and only unused customers", async () => {
    const c = await prisma.customer.findUniqueOrThrow({ where: { name: NAME } });
    await expect(deleteCustomer(pt, c.id)).rejects.toThrow();
    await expect(deleteCustomer(mgr, ptCustomer)).rejects.toThrow(/ลบไม่ได้/);
    await deleteCustomer(mgr, c.id);
    expect(await prisma.customer.findUnique({ where: { id: c.id } })).toBeNull();
  });
});
