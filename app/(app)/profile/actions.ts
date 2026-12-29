"use server";

import { revalidatePath } from "next/cache";
import { getViewer } from "@/lib/auth/session";
import { ProfileSchema, saveMutedTypes, updateOwnProfile } from "@/lib/profile/service";
import { formToObject, zodErrors, type ActionState } from "@/lib/validation/common";

export async function saveProfileAction(_: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  const parsed = ProfileSchema.safeParse(formToObject(form));
  if (!parsed.success) return zodErrors(parsed.error);
  await updateOwnProfile(viewer, parsed.data);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveNotificationTypesAction(_: ActionState, form: FormData): Promise<ActionState> {
  await saveMutedTypes(await getViewer(), form.getAll("types").map(String));
  revalidatePath("/profile");
  return { ok: true };
}
