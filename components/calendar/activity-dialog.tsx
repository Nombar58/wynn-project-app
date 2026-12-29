"use client";

import { useEffect, useState, useTransition } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteActivityAction, restoreActivityAction, saveActivityAction } from "@/app/(app)/calendar/actions";
import { Field, NativeSelect } from "@/components/shell/form-fields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ACTIVITY_LABEL, type ActivityValues } from "@/lib/calendar/kinds";
import { useFormAction } from "@/lib/use-form-action";

export type ActivityOpts = {
  people: { id: string; name: string; initials: string }[]; // empty for Sale Engineers: always themselves
  jobs: { id: string; label: string }[];
  customers: { id: string; name: string }[];
};

export const blankActivity = (date: string, ownerId: string): ActivityValues => ({ ownerId, title: "", type: "VISIT", date, endDate: "", startTime: "", endTime: "", jobId: "none", customerId: "none", note: "", done: false });

const big = "h-11 sm:h-9";

/** Keeps a link the person can no longer pick (e.g. a job that moved to someone else) selectable. */
function LinkSelect({ name, value, options, gone }: { name: string; value: string; options: { id: string; label: string }[]; gone: string }) {
  return (
    <NativeSelect id={name} name={name} defaultValue={value} className={big}>
      <option value="none">ไม่ระบุ</option>
      {value !== "none" && !options.some((o) => o.id === value) && <option value={value}>{gone}</option>}
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.label}
        </option>
      ))}
    </NativeSelect>
  );
}

function ActivityForm({ values, opts, close }: { values: ActivityValues; opts: ActivityOpts; close: () => void }) {
  const { state, pending, formProps } = useFormAction(saveActivityAction);
  const [deleting, start] = useTransition();
  useEffect(() => {
    if (state.ok) {
      close();
      toast.success("บันทึกกิจกรรมแล้ว");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const remove = () =>
    start(async () => {
      const r = await deleteActivityAction(values.id!);
      if (r.error) return void toast.error(r.error);
      close();
      toast.success("ลบกิจกรรมแล้ว", {
        duration: 8000,
        action: {
          label: "เลิกทำ",
          onClick: async () => {
            const back = await restoreActivityAction(values);
            if (back.error) toast.error(back.error);
          },
        },
      });
    });
  const e = state.fieldErrors ?? {};
  return (
    <form {...formProps} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{values.id ? "แก้ไขกิจกรรม" : "เพิ่มกิจกรรม"}</DialogTitle>
        <DialogDescription>กรอกหัวข้อ ประเภท และวันที่ก็บันทึกได้ ช่องอื่นไม่บังคับ</DialogDescription>
      </DialogHeader>
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <div className="grid grid-cols-2 gap-3">
        <Field label="หัวข้อ" name="title" error={e.title} className="col-span-2">
          <Input id="title" name="title" defaultValue={values.title} maxLength={190} className={big} required autoFocus />
        </Field>
        <Field label="ประเภท" name="type" className={opts.people.length ? "" : "col-span-2"}>
          <NativeSelect id="type" name="type" defaultValue={values.type} className={big}>
            {Object.entries(ACTIVITY_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </NativeSelect>
        </Field>
        {opts.people.length > 0 && (
          <Field label="ของใคร" name="ownerId">
            <NativeSelect id="ownerId" name="ownerId" defaultValue={values.ownerId} className={big}>
              {!opts.people.some((p) => p.id === values.ownerId) && <option value={values.ownerId}>ผู้ใช้ที่ปิดใช้งาน</option>}
              {opts.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.initials} · {p.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
        )}
        <Field label="วันที่" name="date" error={e.date}>
          <Input id="date" name="date" type="date" defaultValue={values.date} className={big} required />
        </Field>
        <Field label="ถึงวันที่" name="endDate" error={e.endDate}>
          <Input id="endDate" name="endDate" type="date" defaultValue={values.endDate} className={big} />
        </Field>
        <Field label="เวลาเริ่ม" name="startTime" error={e.startTime}>
          <Input id="startTime" name="startTime" type="time" defaultValue={values.startTime} className={big} />
        </Field>
        <Field label="เวลาสิ้นสุด" name="endTime" error={e.endTime}>
          <Input id="endTime" name="endTime" type="time" defaultValue={values.endTime} className={big} />
        </Field>
        <Field label="ลูกค้า" name="customerId" className="col-span-2">
          <LinkSelect name="customerId" value={values.customerId} options={opts.customers.map((c) => ({ id: c.id, label: c.name }))} gone="ลูกค้าที่ผูกไว้เดิม" />
        </Field>
        <Field label="งานที่เกี่ยวข้อง" name="jobId" className="col-span-2">
          <LinkSelect name="jobId" value={values.jobId} options={opts.jobs} gone="งานที่ผูกไว้เดิม" />
        </Field>
        <Field label="หมายเหตุ" name="note" error={e.note} className="col-span-2">
          <Textarea id="note" name="note" defaultValue={values.note} maxLength={1000} rows={2} />
        </Field>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm sm:min-h-0">
        <Checkbox name="done" defaultChecked={values.done} /> เสร็จแล้ว
      </label>
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        {values.id && (
          <Button type="button" variant="outline" className={`${big} text-danger`} disabled={deleting} onClick={remove}>
            <Trash2 className="size-4" aria-hidden /> ลบ
          </Button>
        )}
        <Button type="submit" className={`${big} flex-1`} disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} บันทึก
        </Button>
      </div>
    </form>
  );
}

export function ActivityDialog({ values, opts, onClose }: { values: ActivityValues | null; opts: ActivityOpts; onClose: () => void }) {
  return (
    <Dialog open={!!values} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">{values && <ActivityForm values={values} opts={opts} close={onClose} />}</DialogContent>
    </Dialog>
  );
}

export function AddActivityButton({ date, ownerId, opts }: { date: string; ownerId: string; opts: ActivityOpts }) {
  const [values, setValues] = useState<ActivityValues | null>(null);
  return (
    <>
      <Button className={big} onClick={() => setValues(blankActivity(date, ownerId))}>
        <Plus className="size-4" aria-hidden /> เพิ่มกิจกรรม
      </Button>
      <ActivityDialog values={values} opts={opts} onClose={() => setValues(null)} />
    </>
  );
}
