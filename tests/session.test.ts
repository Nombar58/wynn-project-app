import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { value: jar.get(k)! } : undefined),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
}));

import { createSession, getViewer, getViewerOrNull, requireManagement } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { DEFAULT_PASSWORD, UserSchema, changePassword, resetPassword, saveUser } from "@/lib/settings/service";
import type { Viewer } from "@/lib/scope-core";

const EMAIL = "zz-session@wynn.local";
const form = { name: "ZZ Session", initials: "ZZS", email: EMAIL, role: "SALE_ENGINEER" as const };
let mgr: Viewer, me: Viewer;

describe("sessions and accounts", () => {
  beforeAll(async () => {
    mgr = (await prisma.user.findUniqueOrThrow({ where: { initials: "MGR" } })) as Viewer;
    me = (await saveUser(mgr, { ...form, active: "on" })) as Viewer;
    await createSession(me.id);
  });
  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    await prisma.$disconnect();
  });

  it("keeps a user on the default password on the password page", async () => {
    expect((await getViewer({ allowDefaultPassword: true })).id).toBe(me.id);
    await expect(getViewer()).rejects.toMatchObject({ digest: expect.stringContaining("/profile/password") });
    await expect(changePassword(me, DEFAULT_PASSWORD, DEFAULT_PASSWORD)).rejects.toThrow();
  });

  it("ends existing sessions when the password changes or is reset", async () => {
    await changePassword(me, DEFAULT_PASSWORD, "zz-new-password");
    expect(await getViewerOrNull()).toBeNull();
    await createSession(me.id);
    expect((await getViewer()).id).toBe(me.id);
    await resetPassword(mgr, me.id);
    expect(await getViewerOrNull()).toBeNull();
  });

  it("only lets management past requireManagement", async () => {
    await changePassword(me, DEFAULT_PASSWORD, "zz-new-password");
    await createSession(me.id);
    await expect(requireManagement()).rejects.toMatchObject({ digest: expect.stringContaining("404") });
  });

  it("deactivates a user when the active box is left unticked", async () => {
    expect(UserSchema.parse(form).active).toBe(false);
    await saveUser(mgr, form, me.id); // an unticked checkbox is missing from the form data
    expect(await getViewerOrNull()).toBeNull();
  });
});
