"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getViewer } from "@/lib/auth/session";
import type { ActivityValues } from "@/lib/calendar/kinds";
import { deleteActivity, saveActivity } from "@/lib/calendar/service";
import { AccessDenied } from "@/lib/scope-core";
import { formToObject, zodErrors, type ActionState } from "@/lib/validation/common";

async function run(fn: () => Promise<unknown>): Promise<ActionState> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof z.ZodError) return zodErrors(e);
    if (e instanceof AccessDenied) return { error: "ไม่มีสิทธิ์ทำรายการนี้" };
    console.error(e);
    return { error: "บันทึกไม่สำเร็จ กรุณาลองใหม่" };
  }
  revalidatePath("/calendar");
  revalidatePath("/profile");
  return { ok: true };
}

export async function saveActivityAction(_: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  return run(() => saveActivity(viewer, formToObject(form) as never, String(form.get("id") ?? "") || undefined));
}

export async function deleteActivityAction(id: string): Promise<ActionState> {
  const viewer = await getViewer();
  return run(() => deleteActivity(viewer, id));
}

/** Undo of a delete: the same entry again, under a new id. */
export async function restoreActivityAction(values: ActivityValues): Promise<ActionState> {
  const viewer = await getViewer();
  return run(() => saveActivity(viewer, values));
}
