"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getViewer } from "@/lib/auth/session";
import {
  JobSchema,
  assignOwner,
  createJob,
  deleteInstallment,
  deleteJob,
  deleteMilestone,
  saveInstallment,
  saveMilestone,
  updateJob,
  updateProgress,
} from "@/lib/jobs/service";
import { AccessDenied } from "@/lib/scope-core";
import { formToObject, zodErrors, type ActionState } from "@/lib/validation/common";

function fail(e: unknown): ActionState {
  if (e instanceof z.ZodError) return zodErrors(e);
  if (e instanceof AccessDenied) return { error: "ไม่มีสิทธิ์แก้ไขรายการนี้" };
  console.error(e);
  return { error: "บันทึกไม่สำเร็จ กรุณาลองใหม่" };
}

export async function saveJobAction(_: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  const id = String(form.get("id") ?? "");
  const data = formToObject(form);
  const parsed = JobSchema.safeParse(data);
  if (!parsed.success) return zodErrors(parsed.error);
  let jobId = id;
  try {
    if (id) await updateJob(viewer, id, data as never);
    else jobId = (await createJob(viewer, data as never)).id;
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/", "layout");
  redirect(`/jobs/${jobId}`);
}

export async function updateProgressAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    await updateProgress(await getViewer(), String(form.get("id") ?? ""), formToObject(form) as never);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteJobAction(id: string): Promise<ActionState> {
  try {
    await deleteJob(await getViewer(), id);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/", "layout");
  redirect("/jobs");
}

export async function assignOwnerAction(jobId: string, ownerId: string | null): Promise<ActionState> {
  try {
    await assignOwner(await getViewer(), jobId, ownerId);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveMilestoneAction(_: ActionState, form: FormData): Promise<ActionState> {
  const jobId = String(form.get("jobId"));
  try {
    await saveMilestone(await getViewer(), jobId, formToObject(form) as never, String(form.get("id") ?? "") || undefined);
  } catch (e) {
    return fail(e);
  }
  revalidatePath(`/jobs/${jobId}`);
  return { ok: true };
}

export async function deleteMilestoneAction(jobId: string, id: string): Promise<ActionState> {
  try {
    await deleteMilestone(await getViewer(), jobId, id);
  } catch (e) {
    return fail(e);
  }
  revalidatePath(`/jobs/${jobId}`);
  return { ok: true };
}

export async function saveInstallmentAction(_: ActionState, form: FormData): Promise<ActionState> {
  const jobId = String(form.get("jobId"));
  try {
    await saveInstallment(await getViewer(), jobId, formToObject(form) as never, String(form.get("id") ?? "") || undefined);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteInstallmentAction(jobId: string, id: string): Promise<ActionState> {
  try {
    await deleteInstallment(await getViewer(), jobId, id);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
