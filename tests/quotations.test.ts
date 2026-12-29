import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { prisma } from "@/lib/db";
import { saveQuote, setExpectedClose, setQuoteStatus } from "@/lib/quotations/service";
import type { Viewer } from "@/lib/scope-core";

let pt: Viewer, cs: Viewer, companyId: string;
const quotes: string[] = [];
const jobs: string[] = [];

describe("quotation service", () => {
  beforeAll(async () => {
    const u = async (ini: string) => {
      const r = await prisma.user.findUniqueOrThrow({ where: { initials: ini } });
      return { id: r.id, role: r.role, name: r.name, initials: r.initials } as Viewer;
    };
    [pt, cs] = await Promise.all([u("PT"), u("CS")]);
    companyId = (await prisma.company.findUniqueOrThrow({ where: { code: "SMOR" } })).id;
  });
  afterAll(async () => {
    await prisma.quotation.deleteMany({ where: { id: { in: quotes } } });
    await prisma.job.deleteMany({ where: { id: { in: jobs } } });
    await prisma.customer.deleteMany({ where: { name: "TEST Q Customer" } });
    await prisma.$disconnect();
  });

  it("marking WON creates exactly one job with the quote's value and owner", async () => {
    const q = await saveQuote(pt, { companyId, customerName: "TEST Q Customer", ownerId: null, quoteNumber: "QT-1", title: "Test fitness room", value: 2_450_000, quoteDate: "", expectedClose: "2026-12-31", probability: 70, note: "" });
    quotes.push(q.id);
    expect(q.ownerId).toBe(pt.id);
    const { jobId } = await setQuoteStatus(pt, q.id, "WON");
    jobs.push(jobId!);
    const job = await prisma.job.findUniqueOrThrow({ where: { id: jobId! } });
    expect(Number(job.value)).toBe(2_450_000);
    expect(job.ownerId).toBe(pt.id);
    const again = await setQuoteStatus(pt, q.id, "WON");
    expect(again.jobId).toBe(jobId);
  });

  it("cannot reopen a won quote while its job counts as a sale, only after cancelling it", async () => {
    await expect(setQuoteStatus(pt, quotes[0], "OPEN")).rejects.toThrow(/ยกเลิกหรือลบงาน/);
    await expect(setQuoteStatus(pt, quotes[0], "LOST")).rejects.toThrow(/ยกเลิกหรือลบงาน/);
    await prisma.job.update({ where: { id: jobs[0] }, data: { status: "CANCELLED" } });
    await setQuoteStatus(pt, quotes[0], "OPEN");
    const q = await prisma.quotation.findUniqueOrThrow({ where: { id: quotes[0] } });
    expect([q.status, q.probability, q.jobId]).toEqual(["OPEN", 50, null]);
    const again = await setQuoteStatus(pt, quotes[0], "WON");
    jobs.push(again.jobId!);
    expect([again.created, again.jobId === jobs[0]]).toEqual([true, false]);
  });

  it("moves the expected close date on its own", async () => {
    await expect(setExpectedClose(cs, quotes[0], "2027-02-01")).rejects.toThrow();
    await expect(setExpectedClose(pt, quotes[0], "")).rejects.toThrow("เลือกวันที่");
    await setExpectedClose(pt, quotes[0], "2027-02-01");
    expect((await prisma.quotation.findUniqueOrThrow({ where: { id: quotes[0] } })).expectedClose).toEqual(new Date("2027-02-01T00:00:00Z"));
  });

  it("other engineers cannot change it", async () => {
    await expect(setQuoteStatus(cs, quotes[0], "LOST")).rejects.toThrow();
  });
});
