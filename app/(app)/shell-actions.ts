"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getViewer } from "@/lib/auth/session";

export async function saveTheme(theme: string) {
  if (!["light", "dark", "system"].includes(theme)) return;
  const v = await getViewer({ allowDefaultPassword: true });
  await prisma.user.update({ where: { id: v.id }, data: { theme } });
}

export async function markRead(id: string) {
  const v = await getViewer();
  await prisma.notification.updateMany({ where: { id, userId: v.id }, data: { read: true } });
  revalidatePath("/", "layout");
}

export async function markAllRead() {
  const v = await getViewer();
  await prisma.notification.updateMany({ where: { userId: v.id, read: false }, data: { read: true } });
  revalidatePath("/", "layout");
}

export async function searchAction(q: string) {
  const { globalSearch } = await import("@/lib/search/service");
  return globalSearch(await getViewer(), String(q ?? ""));
}
