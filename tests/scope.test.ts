import { describe, expect, it } from "vitest";
import { assertCanAccess, ownerWhere, resolveSubject, type Viewer } from "@/lib/scope-core";

const se: Viewer = { id: "u1", role: "SALE_ENGINEER", name: "PT", initials: "PT" };
const mg: Viewer = { id: "m1", role: "MANAGEMENT", name: "MGR", initials: "MGR" };

describe("scope", () => {
  it("sale engineer can never view as someone else", () => {
    expect(resolveSubject(se, "u2")).toBe("u1");
    expect(resolveSubject(se, null)).toBe("u1");
  });
  it("management sees all or views as", () => {
    expect(resolveSubject(mg, null)).toBeNull();
    expect(resolveSubject(mg, "u2")).toBe("u2");
  });
  it("builds where clauses", () => {
    expect(ownerWhere(null)).toEqual({});
    expect(ownerWhere("u1")).toEqual({ ownerId: "u1" });
  });
  it("blocks access to other people's rows", () => {
    expect(() => assertCanAccess(se, "u2")).toThrow();
    expect(() => assertCanAccess(se, null)).toThrow();
    expect(() => assertCanAccess(se, "u1")).not.toThrow();
    expect(() => assertCanAccess(mg, "u2")).not.toThrow();
  });
});
