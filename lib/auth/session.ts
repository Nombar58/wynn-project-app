import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "@/lib/db";
import type { Viewer } from "@/lib/scope-core";
import { SESSION_COOKIE, signSession, verifySession } from "./token";

const MAX_AGE = 60 * 60 * 24 * 7;

export async function createSession(userId: string) {
  const token = await signSession(userId, MAX_AGE);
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
  const userId = token ? await verifySession(token) : null;
  if (!userId) return null;
  const u = await prisma.user.findUnique({ where: { id: userId } });
  if (!u || !u.active) return null;
  return { id: u.id, role: u.role, name: u.name, initials: u.initials, theme: u.theme, mustChangePassword: u.mustChangePassword };
});

export async function getViewer() {
  const v = await getViewerOrNull();
  if (!v) redirect("/login");
  return v;
}
