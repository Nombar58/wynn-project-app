import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { prisma } from "@/lib/db";
import { JobSchema, createJob, getJobForViewer, saveInstallment, updateJob, assignOwner } from "@/lib/jobs/service";
import { startOfTodayUtc } from "@/lib/notifications";
import { cashInstallments } from "@/lib/queries/installments";
import type { Viewer } from "@/lib/scope-core";

let pt: Viewer, cs: Viewer, mgr: Viewer, companyId: string;
const created: string[] = [];
const input = () => ({
  companyId,
  customerName: "TEST Customer",
  ownerId: null as string | null,
  poNumber: "TEST-PO-1",
  title: "Test job",
  poDate: "2026-12-01",
  value: 100_000,
  cost: 75_000,
  status: "IN_PROGRESS" as const,
  progress: 10,
  startDate: "2026-12-01",
  dueDate: "2026-12-31",
  statusNote: "",
  urgent: false,
});

describe("job service", () => {
  beforeAll(async () => {
    const u = async (ini: string) => {
      const r = await prisma.user.findUniqueOrThrow({ where: { initials: ini } });
      return { id: r.id, role: r.role, name: r.name, initials: r.initials } as Viewer;
    };
    [pt, cs, mgr] = await Promise.all([u("PT"), u("CS"), u("MGR")]);
    companyId = (await prisma.company.findUniqueOrThrow({ where: { code: "WYNN" } })).id;
  });
  afterAll(async () => {
    await prisma.job.deleteMany({ where: { id: { in: created } } });
    await prisma.customer.deleteMany({ where: { name: "TEST Customer" } });
    await prisma.$disconnect();
  });

  it("forces owner to self for sale engineers", async () => {
    const j = await createJob(pt, { ...input(), ownerId: cs.id });
    created.push(j.id);
    expect(j.ownerId).toBe(pt.id);
  });

  it("hides other people's jobs and refuses edits (Review Focus 1)", async () => {
    const j = await createJob(cs, input());
    created.push(j.id);
    expect(await getJobForViewer(pt, j.id)).toBeNull();
    expect(await getJobForViewer(mgr, j.id)).not.toBeNull();
    await expect(updateJob(pt, j.id, input())).rejects.toThrow();
    await expect(saveInstallment(pt, j.id, { label: "Down", amount: 1, status: "PLANNED", invoiceDate: "", dueDate: "", paidDate: "" })).rejects.toThrow();
    await expect(assignOwner(pt, j.id, pt.id)).rejects.toThrow();
  });

  it("management can reassign", async () => {
    const j = await createJob(mgr, { ...input(), ownerId: null });
    created.push(j.id);
    await assignOwner(mgr, j.id, pt.id);
    expect((await getJobForViewer(pt, j.id))?.ownerId).toBe(pt.id);
  });

  it("sets 7% VAT on create and follows the value on edit", async () => {
    const j = await createJob(mgr, { ...input(), value: 100_000 });
    created.push(j.id);
    expect(Number(j.vat)).toBe(7_000);
    expect(Number((await updateJob(mgr, j.id, { ...input(), value: 1234.56 })).vat)).toBe(86.42);
  });

  it("charges no VAT on exempt jobs until the option is cleared", async () => {
    const j = await createJob(mgr, { ...input(), vatExempt: "on" });
    created.push(j.id);
    expect([j.vatExempt, Number(j.vat)]).toEqual([true, 0]);
    expect(Number((await updateJob(mgr, j.id, { ...input(), value: 200_000, vatExempt: "on" })).vat)).toBe(0);
    // an unticked checkbox is simply missing from the form data
    const back = await updateJob(mgr, j.id, input());
    expect([back.vatExempt, Number(back.vat)]).toEqual([false, 7_000]);
  });

  it("dates a received installment today unless told otherwise, and clears the date when undone", async () => {
    const j = await createJob(mgr, input());
    created.push(j.id);
    const inst = { label: "Final", amount: 1, status: "PAID" as const, invoiceDate: "", dueDate: "2099-01-15", paidDate: "" };
    await saveInstallment(mgr, j.id, inst);
    const read = () => prisma.billingInstallment.findFirstOrThrow({ where: { jobId: j.id } });
    const i = await read();
    expect(i.paidDate).toEqual(startOfTodayUtc());
    await saveInstallment(mgr, j.id, { ...inst, paidDate: "2026-12-01" }, i.id);
    expect((await read()).paidDate).toEqual(new Date("2026-12-01T00:00:00Z"));
    await saveInstallment(mgr, j.id, { ...inst, status: "PLANNED", paidDate: "2026-12-01" }, i.id);
    expect((await read()).paidDate).toBeNull();
  });

  it("drops unpaid installments of cancelled jobs from cash, keeping money already received", async () => {
    const j = await createJob(mgr, input());
    created.push(j.id);
    const inst = { label: "Down", amount: 1, invoiceDate: "", dueDate: "2026-12-01", paidDate: "" };
    await saveInstallment(mgr, j.id, { ...inst, status: "PAID" });
    await saveInstallment(mgr, j.id, { ...inst, status: "PLANNED" });
    const count = () => prisma.billingInstallment.count({ where: { jobId: j.id, ...cashInstallments } });
    expect(await count()).toBe(2);
    await updateJob(mgr, j.id, { ...input(), status: "CANCELLED" });
    expect(await count()).toBe(1);
  });

  it("stores the product/service type", async () => {
    const j = await createJob(mgr, { ...input(), type: "SERVICE" });
    created.push(j.id);
    expect(j.type).toBe("SERVICE");
    expect((await updateJob(mgr, j.id, { ...input(), type: "PRODUCT" })).type).toBe("PRODUCT");
    expect(JobSchema.parse({ ...input(), type: "" }).type).toBeNull();
    expect(JobSchema.safeParse({ ...input(), type: "OTHER" }).success).toBe(false);
  });

  it("keeps a product group on products and clears it for services", async () => {
    const j = await createJob(mgr, { ...input(), type: "PRODUCT", productGroupId: "pg_pallet" });
    created.push(j.id);
    expect(j.productGroupId).toBe("pg_pallet");
    expect((await updateJob(mgr, j.id, { ...input(), type: "SERVICE", productGroupId: "pg_pallet" })).productGroupId).toBeNull();
  });

  it("validates input", () => {
    expect(JobSchema.safeParse({ ...input(), progress: 120 }).success).toBe(false);
    expect(JobSchema.safeParse({ ...input(), value: -1 }).success).toBe(false);
    expect(JobSchema.safeParse({ ...input(), startDate: "2026-12-31", dueDate: "2026-12-01" }).success).toBe(false);
    expect(JobSchema.safeParse({ ...input(), cost: "" }).success).toBe(true);
  });
});
