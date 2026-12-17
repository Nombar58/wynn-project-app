"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getViewer } from "@/lib/auth/session";
import { IssueSchema, deleteIssue, saveIssue, toggleIssue } from "@/lib/issues/service";
import { AccessDenied } from "@/lib/scope-core";
import { formToObject, zodErrors, type ActionState } from "@/lib/validation/common";

function fail(e: unknown): ActionState {
  if (e instanceof z.ZodError) return zodErrors(e);
  if (e instanceof AccessDenied) return { error: "ไม่มีสิทธิ์แก้ไขรายการนี้" };
  console.error(e);
  return { error: "บันทึกไม่สำเร็จ กรุณาลองใหม่" };
}

export async function saveIssueAction(_: ActionState, form: FormData): Promise<ActionState> {
  const data = formToObject(form);
  const parsed = IssueSchema.safeParse(data);
  if (!parsed.success) return zodErrors(parsed.error);
  try {
    await saveIssue(await getViewer(), data as never, String(form.get("id") ?? "") || undefined);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function toggleIssueAction(id: string, resolved: boolean): Promise<ActionState> {
  try {
    await toggleIssue(await getViewer(), id, resolved);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/issues");
  return { ok: true };
}

export async function deleteIssueAction(id: string): Promise<ActionState> {
  try {
    await deleteIssue(await getViewer(), id);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/issues");
  return { ok: true };
}
