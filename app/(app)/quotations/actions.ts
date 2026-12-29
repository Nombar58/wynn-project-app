"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getViewer } from "@/lib/auth/session";
import { QuoteHasJob, QuoteSchema, deleteQuote, saveQuote, setExpectedClose, setQuoteStatus } from "@/lib/quotations/service";
import { AccessDenied } from "@/lib/scope-core";
import { formToObject, zodErrors, type ActionState } from "@/lib/validation/common";

function fail(e: unknown): ActionState {
  if (e instanceof z.ZodError) return zodErrors(e);
  if (e instanceof AccessDenied) return { error: "ไม่มีสิทธิ์แก้ไขรายการนี้" };
  if (e instanceof QuoteHasJob) return { error: e.message };
  console.error(e);
  return { error: "บันทึกไม่สำเร็จ กรุณาลองใหม่" };
}

export async function saveQuoteAction(_: ActionState, form: FormData): Promise<ActionState> {
  const data = formToObject(form);
  const parsed = QuoteSchema.safeParse(data);
  if (!parsed.success) return zodErrors(parsed.error);
  try {
    await saveQuote(await getViewer(), data as never, String(form.get("id") ?? "") || undefined);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setQuoteStatusAction(id: string, status: "OPEN" | "WON" | "LOST"): Promise<ActionState> {
  try {
    const r = await setQuoteStatus(await getViewer(), id, status);
    revalidatePath("/", "layout");
    return { ok: true, id: r.created ? r.jobId! : undefined };
  } catch (e) {
    return fail(e);
  }
}

export async function setExpectedCloseAction(id: string, date: string): Promise<ActionState> {
  try {
    await setExpectedClose(await getViewer(), id, date);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteQuoteAction(id: string): Promise<ActionState> {
  try {
    await deleteQuote(await getViewer(), id);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
