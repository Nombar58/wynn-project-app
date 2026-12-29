import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { deleteActivity, saveActivity, toggleActivity } from "@/lib/calendar/service";
import { prisma } from "@/lib/db";
import { getCalendar } from "@/lib/queries/calendar";
import type { Viewer } from "@/lib/scope-core";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const from = d("2098-01-01"), to = d("2098-02-01"), today = d("2098-01-10");
const base = { title: "ZZ-CAL", type: "VISIT" as const, date: "2098-01-05" };
let pt: Viewer, cs: Viewer, mgr: Viewer, ptJob: string, csJob: string, csCustomer: string;

describe("calendar", () => {
  beforeAll(async () => {
    const u = async (ini: string) => (await prisma.user.findUniqueOrThrow({ where: { initials: ini } })) as Viewer;
    [pt, cs, mgr] = await Promise.all([u("PT"), u("CS"), u("MGR")]);
    const company = await prisma.company.findFirstOrThrow();
    csCustomer = (await prisma.customer.create({ data: { name: "ZZ-CAL customer" } })).id;
    const job = (ownerId: string, over = {}) =>
      prisma.job.create({ data: { title: "ZZ-CAL job", companyId: company.id, customerId: csCustomer, ownerId, value: 100, status: "IN_PROGRESS", dueDate: d("2098-01-08"), ...over } });
    ptJob = (await job(pt.id)).id;
    csJob = (await job(cs.id)).id;
    await job(pt.id, { status: "CANCELLED", title: "ZZ-CAL cancelled", installments: { create: { label: "x", amount: 1, dueDate: d("2098-01-09") } } });
    await prisma.milestone.create({ data: { jobId: ptJob, name: "ZZ step", plannedDate: d("2098-01-12") } });
    await prisma.billingInstallment.createMany({
      data: [
        { jobId: ptJob, label: "ZZ due", amount: 1, dueDate: d("2098-01-20") },
        { jobId: ptJob, label: "ZZ paid", amount: 1, dueDate: d("2098-01-21"), status: "PAID" },
      ],
    });
    await prisma.quotation.create({ data: { title: "ZZ-CAL quote", companyId: company.id, customerId: csCustomer, ownerId: pt.id, value: 1, expectedClose: d("2098-01-22") } });
    await prisma.issue.create({ data: { topic: "ZZ-CAL issue", ownerId: pt.id, dueDate: d("2098-01-23") } });
  });
  afterAll(async () => {
    await prisma.activity.deleteMany({ where: { title: { startsWith: "ZZ-CAL" } } });
    await prisma.quotation.deleteMany({ where: { title: { startsWith: "ZZ-CAL" } } });
    await prisma.issue.deleteMany({ where: { topic: { startsWith: "ZZ-CAL" } } });
    await prisma.job.deleteMany({ where: { title: { startsWith: "ZZ-CAL" } } });
    await prisma.customer.deleteMany({ where: { name: { startsWith: "ZZ-CAL" } } });
    await prisma.$disconnect();
  });

  it("gathers what is still to do and leaves out cancelled jobs and paid bills", async () => {
    const items = await getCalendar(pt, { from, to, today });
    expect(items.map((i) => i.kind)).toEqual(["JOB", "MILESTONE", "BILLING", "QUOTE", "ISSUE"]);
    expect(items[0]).toMatchObject({ late: true, href: `/jobs/${ptJob}` });
    expect(items[1].late).toBe(false);
    expect((await getCalendar(pt, { from, to, today, kinds: ["QUOTE"] })).map((i) => i.kind)).toEqual(["QUOTE"]);
  });

  it("shows a sale engineer only their own, whoever they ask for", async () => {
    const a = await saveActivity(cs, base);
    expect((await getCalendar(pt, { from, to, today, who: [cs.id] })).every((i) => i.ownerId === pt.id)).toBe(true);
    expect((await getCalendar(mgr, { from, to, today, who: [cs.id] })).map((i) => i.ownerId)).toEqual([cs.id, cs.id]);
    const all = await getCalendar(mgr, { from, to, today });
    expect(new Set(all.map((i) => i.ownerId))).toEqual(new Set([pt.id, cs.id]));
    await expect(saveActivity(pt, base, a.id)).rejects.toThrow();
    await expect(toggleActivity(pt, a.id, true)).rejects.toThrow();
    await expect(deleteActivity(pt, a.id)).rejects.toThrow();
    await deleteActivity(cs, a.id);
  });

  it("pins the owner for a sale engineer; management can enter it for anyone", async () => {
    expect((await saveActivity(pt, { ...base, ownerId: cs.id })).ownerId).toBe(pt.id);
    expect((await saveActivity(mgr, { ...base, ownerId: cs.id })).ownerId).toBe(cs.id);
    expect((await saveActivity(mgr, base)).ownerId).toBe(mgr.id);
    await expect(saveActivity(mgr, { ...base, ownerId: "nope" })).rejects.toThrow();
  });

  it("links only jobs and customers they may see", async () => {
    await expect(saveActivity(pt, { ...base, jobId: csJob })).rejects.toThrow();
    const lonely = await prisma.customer.create({ data: { name: "ZZ-CAL lonely" } });
    await expect(saveActivity(pt, { ...base, customerId: lonely.id })).rejects.toThrow();
    const a = await saveActivity(pt, { ...base, jobId: ptJob, customerId: csCustomer });
    // the job moves to someone else: the entry can still be edited, without showing the job any more
    await prisma.job.update({ where: { id: ptJob }, data: { ownerId: cs.id } });
    await saveActivity(pt, { ...base, title: "ZZ-CAL edited", jobId: ptJob }, a.id);
    const item = (await getCalendar(pt, { from, to, today })).find((i) => i.title === "ZZ-CAL edited")!;
    expect(item.sub).not.toContain("ZZ-CAL job");
    await prisma.job.update({ where: { id: ptJob }, data: { ownerId: pt.id } });
  });

  it("shows an entry that spans months in both", async () => {
    await saveActivity(pt, { ...base, title: "ZZ-CAL span", date: "2098-01-30", endDate: "2098-02-02" });
    const has = async (f: string, t: string) => (await getCalendar(pt, { from: d(f), to: d(t), today })).some((i) => i.title === "ZZ-CAL span");
    expect(await has("2098-01-01", "2098-02-01")).toBe(true);
    expect(await has("2098-02-01", "2098-03-01")).toBe(true);
    expect(await has("2098-02-03", "2098-03-01")).toBe(false);
  });

  it("rejects impossible times and dates", async () => {
    for (const bad of [
      { startTime: "10:00", endTime: "09:00" },
      { endTime: "09:00" },
      { startTime: "25:00" },
      { endDate: "2098-01-01" },
      { date: "" },
      { title: " " },
    ])
      await expect(saveActivity(pt, { ...base, ...bad })).rejects.toThrow();
    expect(await saveActivity(pt, { ...base, startTime: "09:00", endTime: "10:30", endDate: base.date })).toMatchObject({ startTime: "09:00", endDate: null });
  });
});
