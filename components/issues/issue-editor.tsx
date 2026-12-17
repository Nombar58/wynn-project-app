"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { deleteIssueAction, saveIssueAction, toggleIssueAction } from "@/app/(app)/issues/actions";
import { ConfirmDelete } from "@/components/jobs/job-editors";
import { Field, NativeSelect } from "@/components/shell/form-fields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "@/lib/validation/common";

export type IssueValues = { id?: string; companyId: string; customerName: string; ownerId: string; topic: string; problem: string; solution: string; dueDate: string; statusText: string; resolved: boolean };
type Opts = { companies: { id: string; name: string }[]; customers: string[]; engineers: { id: string; initials: string; name: string }[]; canAssign: boolean };

function IssueForm({ values, opts, close }: { values: IssueValues; opts: Opts; close: () => void }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveIssueAction, {});
  const router = useRouter();
  useEffect(() => {
    if (state.ok) {
      close();
      toast.success("บันทึกแล้ว");
      router.refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{values.id ? "แก้ไขปัญหา / Action" : "เพิ่มปัญหา / Action Plan"}</DialogTitle>
        <DialogDescription>ปัญหา อุปสรรค และแนวทางแก้ไขที่มติประชุมเห็นชอบ</DialogDescription>
      </DialogHeader>
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="หัวข้อปัญหา" name="topic" error={e.topic} className="sm:col-span-2">
          <Input id="topic" name="topic" defaultValue={values.topic} required autoFocus />
        </Field>
        <Field label="บริษัท" name="companyId">
          <NativeSelect id="companyId" name="companyId" defaultValue={values.companyId}>
            <option value="none">ทุกบริษัท (ALL)</option>
            {opts.companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="ลูกค้า" name="customerName">
          <Input id="customerName" name="customerName" list="i-customers" defaultValue={values.customerName} />
          <datalist id="i-customers">
            {opts.customers.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <Field label="รายละเอียดปัญหา" name="problem" className="sm:col-span-2">
          <Textarea id="problem" name="problem" rows={2} maxLength={1000} defaultValue={values.problem} />
        </Field>
        <Field label="แนวทางแก้ไข (มติประชุม)" name="solution" className="sm:col-span-2">
          <Textarea id="solution" name="solution" rows={2} maxLength={1000} defaultValue={values.solution} />
        </Field>
        <Field label="กำหนดเสร็จ" name="dueDate" error={e.dueDate}>
          <Input id="dueDate" name="dueDate" type="date" defaultValue={values.dueDate} />
        </Field>
        {opts.canAssign && (
          <Field label="ผู้รับผิดชอบ" name="ownerId">
            <NativeSelect id="ownerId" name="ownerId" defaultValue={values.ownerId}>
              <option value="none">ยังไม่ระบุ</option>
              {opts.engineers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.initials} · {u.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
        )}
        <Field label="สถานะ / ความคืบหน้า" name="statusText" className="sm:col-span-2">
          <Textarea id="statusText" name="statusText" rows={2} maxLength={1000} defaultValue={values.statusText} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox name="resolved" defaultChecked={values.resolved} /> แก้ไขเรียบร้อยแล้ว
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

export function IssueDialog({ values, opts, trigger }: { values?: IssueValues; opts: Opts; trigger?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const blank: IssueValues = { companyId: "none", customerName: "", ownerId: "none", topic: "", problem: "", solution: "", dueDate: "", statusText: "", resolved: false };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button className="h-9">
            <Plus className="size-4" aria-hidden /> เพิ่มปัญหา
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">{open && <IssueForm values={values ?? blank} opts={opts} close={() => setOpen(false)} />}</DialogContent>
    </Dialog>
  );
}

export function IssueRowActions({ values, opts }: { values: IssueValues; opts: Opts }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="flex items-center gap-1">
      <label className="mr-1 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Checkbox
          checked={values.resolved}
          disabled={pending}
          aria-label="แก้ไขเรียบร้อยแล้ว"
          onCheckedChange={(v) =>
            start(async () => {
              const r = await toggleIssueAction(values.id!, v === true);
              if (r.error) toast.error(r.error);
              else router.refresh();
            })
          }
        />
        เสร็จ
      </label>
      <IssueDialog
        values={values}
        opts={opts}
        trigger={
          <Button variant="ghost" size="icon" className="size-8" aria-label="แก้ไข">
            <Pencil className="size-4" aria-hidden />
          </Button>
        }
      />
      <ConfirmDelete description="ลบรายการนี้" onConfirm={() => deleteIssueAction(values.id!)} />
    </div>
  );
}
