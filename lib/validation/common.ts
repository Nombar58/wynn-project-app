import { z } from "zod";

/** "" | null | undefined → null; "yyyy-mm-dd" → UTC Date */
export const optDate = z
  .union([z.string(), z.date(), z.null(), z.undefined()])
  .transform((v, ctx) => {
    if (v == null || v === "") return null;
    const d = v instanceof Date ? v : new Date(`${v}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "วันที่ไม่ถูกต้อง" });
      return z.NEVER;
    }
    return d;
  });

export const money = z.coerce.number({ message: "กรอกตัวเลข" }).finite().min(0, "ต้องไม่ติดลบ").max(999_999_999_999);

export const optMoney = z
  .union([z.literal(""), z.null(), z.undefined(), z.coerce.number()])
  .transform((v, ctx) => {
    if (v === "" || v == null) return null;
    if (!Number.isFinite(v) || v < 0) {
      ctx.addIssue({ code: "custom", message: "ต้องไม่ติดลบ" });
      return z.NEVER;
    }
    return v;
  });

/** "" | "none" | missing → null. nullish(), not a union with undefined: zod rejects a missing key for the latter. */
export const optId = z
  .string()
  .nullish()
  .transform((v) => (v && v !== "none" ? v : null));

export function formToObject(form: FormData): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const [k, v] of form.entries()) o[k] = typeof v === "string" ? v : "";
  return o;
}

export type ActionState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string>; id?: string };

export function zodErrors(err: z.ZodError): ActionState {
  const fieldErrors: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? "_");
    if (!fieldErrors[k]) fieldErrors[k] = i.message;
  }
  return { error: "กรุณาตรวจสอบข้อมูล", fieldErrors };
}
