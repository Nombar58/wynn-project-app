import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { NOTIFICATION_TYPES } from "@/lib/domain/notify-labels";
import type { Viewer } from "@/lib/scope-core";

/** Only what people may change about themselves: email, initials and role stay with Management. */
export const ProfileSchema = z.object({
  name: z.string().trim().min(1, "กรอกชื่อ").max(190, "ยาวเกิน 190 ตัวอักษร"),
  position: z.string().trim().max(100, "ยาวเกิน 100 ตัวอักษร").default(""),
  phone: z.string().trim().max(50, "ยาวเกิน 50 ตัวอักษร").default(""),
  lineId: z.string().trim().max(100, "ยาวเกิน 100 ตัวอักษร").default(""),
});

export async function updateOwnProfile(viewer: Viewer, input: z.input<typeof ProfileSchema>) {
  await prisma.user.update({ where: { id: viewer.id }, data: ProfileSchema.parse(input) });
}

/** `wanted`: the types they still want. Everything else is stored as muted. */
export async function saveMutedTypes(viewer: Viewer, wanted: string[]) {
  await prisma.user.update({ where: { id: viewer.id }, data: { mutedTypes: NOTIFICATION_TYPES.filter((t) => !wanted.includes(t)).join(",") } });
}
