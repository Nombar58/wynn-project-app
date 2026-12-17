import { describe, expect, it } from "vitest";
import { jobStatusWhere } from "@/lib/jobs/filters";

const today = new Date(Date.UTC(2026, 11, 17));

describe("jobStatusWhere", () => {
  it("IN_PROGRESS excludes overdue jobs", () => {
    expect(jobStatusWhere("IN_PROGRESS", today)).toEqual({
      status: "IN_PROGRESS",
      OR: [{ dueDate: null }, { dueDate: { gte: today } }],
    });
  });
  it("OVERDUE is open jobs past due", () => {
    expect(jobStatusWhere("OVERDUE", today)).toEqual({ status: { in: ["NEW", "IN_PROGRESS"] }, dueDate: { lt: today } });
  });
  it("OPEN keeps late jobs", () => {
    expect(jobStatusWhere("OPEN", today)).toEqual({ status: { in: ["NEW", "IN_PROGRESS"] } });
  });
  it("closed statuses filter directly; empty means no filter", () => {
    expect(jobStatusWhere("PAID", today)).toEqual({ status: "PAID" });
    expect(jobStatusWhere(undefined, today)).toEqual({});
  });
});
