import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { isManagement, type Viewer } from "@/lib/scope-core";
import { SESSION_COOKIE, signSession, verifySession } from "./token";

const MAX_AGE = 60 * 60 * 24 * 7;

/** Changes whenever the password does, so a reset or change signs out every other device. */
const passwordStamp = (passwordHash: string) => createHash("sha256").update(passwordHash).digest("base64url").slice(0, 22);

export async function createSession(userId: string) {
  const { passwordHash } = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } });
  const token = await signSession(userId, passwordStamp(passwordHash), MAX_AGE);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // HTTPS-only in production; set COOKIE_SECURE=false only while testing a host over plain http
    secure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === "true" : process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export const getViewerOrNull = cache(async (): Promise<(Viewer & { theme: string; mustChangePassword: boolean }) | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = token ? await verifySession(token) : null;
  if (!session) return null;
  const u = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!u || !u.active || session.stamp !== passwordStamp(u.passwordHash)) return null;
  return { id: u.id, role: u.role, name: u.name, initials: u.initials, theme: u.theme, mustChangePassword: u.mustChangePassword };
});

/** The signed-in user. Anyone still on the default password is sent to change it first. */
export async function getViewer({ allowDefaultPassword = false } = {}) {
  const v = await getViewerOrNull();
  if (!v) redirect("/login");
  if (v.mustChangePassword && !allowDefaultPassword) redirect("/profile/password?first=1");
  return v;
}

/** Call in every management-only page: a check in the layout alone does not stop the page's data being sent. */
export async function requireManagement() {
  const v = await getViewer();
  if (!isManagement(v)) notFound();
  return v;
}
