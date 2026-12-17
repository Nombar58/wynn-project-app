"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getViewer } from "@/lib/auth/session";
import { CustomerSchema, DuplicateCustomer, deleteCustomer, saveCustomer } from "@/lib/customers/service";
import { AccessDenied } from "@/lib/scope-core";
import { formToObject, zodErrors, type ActionState } from "@/lib/validation/common";

export async function saveCustomerAction(_: ActionState, form: FormData): Promise<ActionState> {
  const data = formToObject(form);
  const parsed = CustomerSchema.safeParse(data);
  if (!parsed.success) return zodErrors(parsed.error);
  try {
    const c = await saveCustomer(await getViewer(), parsed.data, String(form.get("id") ?? "") || undefined);
    revalidatePath("/customers", "layout");
    return { ok: true, id: c.id };
  } catch (e) {
    if (e instanceof DuplicateCustomer) return { fieldErrors: { name: e.message } };
    if (e instanceof AccessDenied) return { error: "ไม่มีสิทธิ์แก้ไขลูกค้ารายนี้" };
    if (e instanceof z.ZodError) return zodErrors(e);
    console.error(e);
    return { error: "บันทึกไม่สำเร็จ กรุณาลองใหม่" };
  }
}

export async function deleteCustomerAction(id: string): Promise<ActionState> {
  try {
    await deleteCustomer(await getViewer(), id);
  } catch (e) {
    if (e instanceof AccessDenied) return { error: "ไม่มีสิทธิ์ลบลูกค้า" };
    return { error: e instanceof Error ? e.message : "ลบไม่สำเร็จ" };
  }
  revalidatePath("/customers");
  return { ok: true };
}
