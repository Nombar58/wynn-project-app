"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSession, getViewer } from "@/lib/auth/session";
import { AccessDenied } from "@/lib/scope-core";
import { UserSchema, changePassword, deleteProductGroup, resetPassword, saveProductGroup, saveTarget, saveUser } from "@/lib/settings/service";
import { formToObject, zodErrors, type ActionState } from "@/lib/validation/common";

function fail(e: unknown): ActionState {
  if (e instanceof z.ZodError) return zodErrors(e);
  if (e instanceof AccessDenied) return { error: "ไม่มีสิทธิ์ทำรายการนี้" };
  if (e && typeof e === "object" && "code" in e && e.code === "P2002") return { error: "อีเมลหรือชื่อย่อนี้มีอยู่แล้ว" };
  if (e instanceof Error) return { error: e.message };
  return { error: "บันทึกไม่สำเร็จ" };
}

export async function saveUserAction(_: ActionState, form: FormData): Promise<ActionState> {
  const data = formToObject(form);
  const parsed = UserSchema.safeParse(data);
  if (!parsed.success) return zodErrors(parsed.error);
  try {
    await saveUser(await getViewer(), data as never, String(form.get("id") ?? "") || undefined);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/settings/users");
  return { ok: true };
}

export async function resetPasswordAction(id: string): Promise<ActionState> {
  try {
    await resetPassword(await getViewer(), id);
  } catch (e) {
    return fail(e);
  }
  return { ok: true };
}

export async function saveTargetsAction(_: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  const year = Number(form.get("year"));
  try {
    for (const [k, v] of form.entries()) {
      if (!k.startsWith("target:")) continue;
      const amount = String(v).replace(/,/g, "").trim();
      if (amount === "") continue;
      await saveTarget(viewer, { companyId: k.slice(7), year, amount: Number(amount) });
    }
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveProductGroupAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    await saveProductGroup(await getViewer(), { name: String(form.get("name") ?? "") }, String(form.get("id") ?? "") || undefined);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteProductGroupAction(id: string): Promise<ActionState> {
  try {
    await deleteProductGroup(await getViewer(), id);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function changePasswordAction(_: ActionState, form: FormData): Promise<ActionState> {
  const next = String(form.get("next") ?? "");
  if (next !== String(form.get("confirm") ?? "")) return { error: "รหัสผ่านใหม่ไม่ตรงกัน", fieldErrors: { confirm: "รหัสผ่านไม่ตรงกัน" } };
  try {
    const viewer = await getViewer({ allowDefaultPassword: true });
    await changePassword(viewer, String(form.get("current") ?? ""), next);
    await createSession(viewer.id); // the old session ended with the old password
  } catch (e) {
    if (e instanceof AccessDenied) return { error: "รหัสผ่านปัจจุบันไม่ถูกต้อง", fieldErrors: { current: "ไม่ถูกต้อง" } };
    return fail(e);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
