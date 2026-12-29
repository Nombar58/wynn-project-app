"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  assignOwnerAction,
  deleteInstallmentAction,
  deleteJobAction,
  deleteMilestoneAction,
  saveInstallmentAction,
  saveMilestoneAction,
} from "@/app/(app)/jobs/actions";
import { Field, NativeSelect } from "@/components/shell/form-fields";
import { StatusPill } from "@/components/shell/ui";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatThb } from "@/lib/domain/money";
import { INSTALLMENT_STATUS, fmtDate } from "@/lib/format";
import { useFormAction } from "@/lib/use-form-action";
import type { ActionState } from "@/lib/validation/common";

export function ConfirmDelete({ label, onConfirm, title = "ยืนยันการลบ", description }: { label?: string; title?: string; description: string; onConfirm: () => Promise<ActionState | void> }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={label ? "outline" : "ghost"} size={label ? "sm" : "icon"} className={label ? "text-danger" : "size-8 text-muted-foreground hover:text-danger"} aria-label={label ?? "ลบ"}>
          <Trash2 className="size-4" aria-hidden />
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            ยกเลิก
          </Button>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await onConfirm();
                if (r && r.error) toast.error(r.error);
                else setOpen(false);
              })
            }
          >
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} ลบ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteJobButton({ id }: { id: string }) {
  return <ConfirmDelete label="ลบงาน" description="งานนี้ รวมถึง Timeline และงวดวางบิล จะถูกลบถาวร และกู้คืนไม่ได้" onConfirm={() => deleteJobAction(id)} />;
}

export function OwnerAssign({ jobId, ownerId, engineers }: { jobId: string; ownerId: string | null; engineers: { id: string; initials: string; name: string }[] }) {
  const [pending, start] = useTransition();
  return (
    <NativeSelect
      aria-label="ผู้รับผิดชอบ"
      className="h-8 w-auto"
      defaultValue={ownerId ?? "none"}
      disabled={pending}
      onChange={(e) =>
        start(async () => {
          const v = e.target.value;
          const r = await assignOwnerAction(jobId, v === "none" ? null : v);
          if (r.error) toast.error(r.error);
          else toast.success("เปลี่ยนผู้รับผิดชอบแล้ว");
        })
      }
    >
      <option value="none">ยังไม่ระบุ</option>
      {engineers.map((u) => (
        <option key={u.id} value={u.id}>
          {u.initials} · {u.name}
        </option>
      ))}
    </NativeSelect>
  );
}

function useCloseOnSuccess(state: ActionState, close: () => void, msg: string) {
  const router = useRouter();
  useEffect(() => {
    if (state.ok) {
      close();
      toast.success(msg);
      router.refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
}

type Milestone = { id: string; name: string; plannedDate: string; actualDate: string; done: boolean };

function MilestoneDialog({ jobId, m, trigger }: { jobId: string; m?: Milestone; trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>{open && <MilestoneForm jobId={jobId} m={m} close={() => setOpen(false)} />}</DialogContent>
    </Dialog>
  );
}

function MilestoneForm({ jobId, m, close }: { jobId: string; m?: Milestone; close: () => void }) {
  const { state, pending, formProps } = useFormAction(saveMilestoneAction);
  useCloseOnSuccess(state, close, "บันทึกขั้นตอนแล้ว");
  const e = state.fieldErrors ?? {};
  return (
    <form {...formProps} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{m ? "แก้ไขขั้นตอน" : "เพิ่มขั้นตอน (Milestone)"}</DialogTitle>
        <DialogDescription>เช่น ออกแบบ, สั่งของ, ติดตั้ง, ส่งมอบ</DialogDescription>
      </DialogHeader>
      <input type="hidden" name="jobId" value={jobId} />
      {m && <input type="hidden" name="id" value={m.id} />}
      <Field label="ชื่อขั้นตอน" name="name" error={e.name}>
        <Input id="name" name="name" defaultValue={m?.name} required autoFocus />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="วันที่วางแผน" name="plannedDate" error={e.plannedDate}>
          <Input id="plannedDate" name="plannedDate" type="date" defaultValue={m?.plannedDate} />
        </Field>
        <Field label="วันที่เสร็จจริง" name="actualDate" error={e.actualDate}>
          <Input id="actualDate" name="actualDate" type="date" defaultValue={m?.actualDate} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox name="done" defaultChecked={m?.done} /> เสร็จแล้ว
      </label>
      {state.error && <p className="text-sm text-danger">{state.error}</p>}
      <DialogFooter>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} บันทึก
        </Button>
      </DialogFooter>
    </form>
  );
}

export function Milestones({ jobId, items, editable }: { jobId: string; items: Milestone[]; editable: boolean }) {
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold">ขั้นตอนงาน</h3>
        {editable && (
          <MilestoneDialog
            jobId={jobId}
            trigger={
              <Button size="sm" variant="outline">
                <Plus className="size-4" aria-hidden /> เพิ่มขั้นตอน
              </Button>
            }
          />
        )}
      </div>
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">ยังไม่มีขั้นตอน — เพิ่มเพื่อติดตาม Timeline ของงาน</p>
      ) : (
        <ol className="relative space-y-3 border-l pl-5">
          {items.map((m) => (
            <li key={m.id} className="relative">
              <span className={`absolute top-1.5 -left-[26px] size-2.5 rounded-full ring-4 ring-card ${m.done ? "bg-success" : "bg-muted-foreground"}`} aria-hidden />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-medium">{m.name}</div>
                  <div className="text-xs text-muted-foreground">
                    แผน {fmtDate(m.plannedDate || null)} {m.actualDate && `· เสร็จจริง ${fmtDate(m.actualDate)}`}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {m.done ? <StatusPill tone="good">เสร็จ</StatusPill> : <StatusPill tone="neutral">รอ</StatusPill>}
                  {editable && (
                    <>
                      <MilestoneDialog
                        jobId={jobId}
                        m={m}
                        trigger={
                          <Button variant="ghost" size="icon" className="size-8" aria-label="แก้ไข">
                            <Pencil className="size-4" aria-hidden />
                          </Button>
                        }
                      />
                      <ConfirmDelete description={`ลบขั้นตอน “${m.name}”`} onConfirm={() => deleteMilestoneAction(jobId, m.id)} />
                    </>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

type Installment = { id: string; label: string; amount: number; invoiceDate: string; dueDate: string; paidDate: string; status: "PLANNED" | "INVOICED" | "PAID" };

function InstallmentDialog({ jobId, i, trigger, suggested }: { jobId: string; i?: Installment; trigger: React.ReactNode; suggested?: number }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>{open && <InstallmentForm jobId={jobId} i={i} suggested={suggested} close={() => setOpen(false)} />}</DialogContent>
    </Dialog>
  );
}

function InstallmentForm({ jobId, i, suggested, close }: { jobId: string; i?: Installment; suggested?: number; close: () => void }) {
  const { state, pending, formProps } = useFormAction(saveInstallmentAction);
  useCloseOnSuccess(state, close, "บันทึกงวดแล้ว");
  const e = state.fieldErrors ?? {};
  return (
    <form {...formProps} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{i ? "แก้ไขงวดวางบิล" : "เพิ่มงวดวางบิล / รับเงิน"}</DialogTitle>
        <DialogDescription>ใช้คำนวณ Cash Flow และแจ้งเตือนครบกำหนดรับเงิน</DialogDescription>
      </DialogHeader>
      <input type="hidden" name="jobId" value={jobId} />
      {i && <input type="hidden" name="id" value={i.id} />}
      <div className="grid grid-cols-2 gap-3">
        <Field label="ชื่องวด" name="label" error={e.label}>
          <Input id="label" name="label" defaultValue={i?.label ?? "Down 50%"} required />
        </Field>
        <Field label="จำนวนเงิน (บาท)" name="amount" error={e.amount}>
          <Input id="amount" name="amount" type="number" step="0.01" min="0" defaultValue={i?.amount ?? suggested ?? ""} required />
        </Field>
        <Field label="วันที่วางบิล" name="invoiceDate" error={e.invoiceDate}>
          <Input id="invoiceDate" name="invoiceDate" type="date" defaultValue={i?.invoiceDate} />
        </Field>
        <Field label="ครบกำหนดรับเงิน" name="dueDate" error={e.dueDate}>
          <Input id="dueDate" name="dueDate" type="date" defaultValue={i?.dueDate} />
        </Field>
        <Field label="สถานะ" name="status">
          <NativeSelect id="status" name="status" defaultValue={i?.status ?? "PLANNED"}>
            <option value="PLANNED">วางแผน</option>
            <option value="INVOICED">วางบิลแล้ว</option>
            <option value="PAID">รับเงินแล้ว</option>
          </NativeSelect>
        </Field>
        <Field label="วันที่รับเงินจริง" name="paidDate" error={e.paidDate} hint="ใช้เมื่อสถานะเป็นรับเงินแล้ว เว้นว่าง = วันนี้">
          <Input id="paidDate" name="paidDate" type="date" defaultValue={i?.paidDate} />
        </Field>
      </div>
      {state.error && <p className="text-sm text-danger">{state.error}</p>}
      <DialogFooter>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} บันทึก
        </Button>
      </DialogFooter>
    </form>
  );
}

export function Installments({ jobId, items, editable, remaining, today }: { jobId: string; items: Installment[]; editable: boolean; remaining: number; today: string }) {
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold">งวดวางบิล / รับเงิน</h3>
        {editable && (
          <InstallmentDialog
            jobId={jobId}
            suggested={remaining > 0 ? remaining : undefined}
            trigger={
              <Button size="sm" variant="outline">
                <Plus className="size-4" aria-hidden /> เพิ่มงวด
              </Button>
            }
          />
        )}
      </div>
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">ยังไม่มีงวดวางบิล — เพิ่มเพื่อให้ Cash Flow และแจ้งเตือนรับเงินทำงาน</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-2 font-medium">งวด</th>
                <th className="py-2 text-right font-medium">จำนวนเงิน</th>
                <th className="py-2 pl-4 font-medium">วางบิล</th>
                <th className="py-2 font-medium">ครบกำหนด</th>
                <th className="py-2 font-medium">รับเงิน</th>
                <th className="py-2 font-medium">สถานะ</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((i) => {
                const late = i.status !== "PAID" && i.dueDate && i.dueDate < today;
                return (
                  <tr key={i.id} className="border-b last:border-0">
                    <td className="py-2">{i.label}</td>
                    <td className="py-2 text-right tabular-nums">{formatThb(i.amount)}</td>
                    <td className="py-2 pl-4">{fmtDate(i.invoiceDate || null)}</td>
                    <td className={`py-2 ${late ? "font-medium text-danger" : ""}`}>{fmtDate(i.dueDate || null)}</td>
                    <td className="py-2">{fmtDate(i.paidDate || null)}</td>
                    <td className="py-2">
                      <StatusPill tone={late ? "bad" : INSTALLMENT_STATUS[i.status].tone}>{late ? "เลยกำหนด" : INSTALLMENT_STATUS[i.status].label}</StatusPill>
                    </td>
                    <td className="py-2 text-right whitespace-nowrap">
                      {editable && (
                        <>
                          <InstallmentDialog
                            jobId={jobId}
                            i={i}
                            trigger={
                              <Button variant="ghost" size="icon" className="size-8" aria-label="แก้ไข">
                                <Pencil className="size-4" aria-hidden />
                              </Button>
                            }
                          />
                          <ConfirmDelete description={`ลบงวด “${i.label}”`} onConfirm={() => deleteInstallmentAction(jobId, i.id)} />
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
