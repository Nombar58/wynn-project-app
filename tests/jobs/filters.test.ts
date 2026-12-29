import { describe, expect, it } from "vitest";
import { jobStatusWhere, jobTypeWhere, productGroupWhere } from "@/lib/jobs/filters";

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

describe("jobTypeWhere", () => {
  it("filters by type, by unclassified, and ignores unknown values", () => {
    expect(jobTypeWhere("SERVICE")).toEqual({ type: "SERVICE" });
    expect(jobTypeWhere("NONE")).toEqual({ type: null });
    expect(jobTypeWhere("junk")).toEqual({});
    expect(jobTypeWhere(undefined)).toEqual({});
  });
});

describe("productGroupWhere", () => {
  it("filters by group; NONE means ungrouped products, not services", () => {
    expect(productGroupWhere("pg_pallet")).toEqual({ productGroupId: "pg_pallet" });
    expect(productGroupWhere("NONE")).toEqual({ type: "PRODUCT", productGroupId: null });
    expect(productGroupWhere(undefined)).toEqual({});
  });
});
