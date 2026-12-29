"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { KeyRound, Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { saveNotificationTypesAction, saveProfileAction } from "@/app/(app)/profile/actions";
import { Field } from "@/components/shell/form-fields";
import { Panel } from "@/components/shell/ui";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useFormAction } from "@/lib/use-form-action";

export type ProfileValues = { name: string; initials: string; email: string; role: string; position: string; phone: string; lineId: string };

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm break-words">{value || "—"}</dd>
    </div>
  );
}

function EditForm({ values, close }: { values: ProfileValues; close: () => void }) {
  const { state, pending, formProps } = useFormAction(saveProfileAction);
  useEffect(() => {
    if (state.ok) {
      close();
      toast.success("บันทึกข้อมูลแล้ว");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const e = state.fieldErrors ?? {};
  return (
    <form {...formProps} className="space-y-3">
      <Field label="ชื่อ" name="name" error={e.name}>
        <Input id="name" name="name" defaultValue={values.name} autoComplete="name" required autoFocus />
      </Field>
      <Field label="ตำแหน่ง" name="position" error={e.position}>
        <Input id="position" name="position" defaultValue={values.position} autoComplete="organization-title" />
      </Field>
      <Field label="โทรศัพท์" name="phone" error={e.phone}>
        <Input id="phone" name="phone" type="tel" defaultValue={values.phone} autoComplete="tel" />
      </Field>
      <Field label="LINE ID" name="lineId" error={e.lineId}>
        <Input id="lineId" name="lineId" defaultValue={values.lineId} />
      </Field>
      {state.error && <p className="text-sm text-danger">{state.error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="h-11 sm:h-9" onClick={close}>
          ยกเลิก
        </Button>
        <Button type="submit" className="h-11 sm:h-9" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} บันทึก
        </Button>
      </div>
    </form>
  );
}

export function ProfileCard({ values }: { values: ProfileValues }) {
  const [editing, setEditing] = useState(false);
  return (
    <Panel>
      <div className="mb-5 flex items-center gap-3">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary/15 text-lg font-semibold text-primary" aria-hidden>
          {values.initials}
        </span>
        <div className="min-w-0">
          <h2 className="font-semibold break-words">{values.name}</h2>
          <p className="text-sm text-muted-foreground">{values.role}</p>
        </div>
      </div>
      {editing ? (
        <EditForm values={values} close={() => setEditing(false)} />
      ) : (
        <>
          <dl className="space-y-3">
            <Row label="ตำแหน่ง" value={values.position} />
            <Row label="โทรศัพท์" value={values.phone} />
            <Row label="LINE ID" value={values.lineId} />
          </dl>
          <dl className="mt-4 space-y-3 border-t pt-4">
            <Row label="อีเมล (ใช้เข้าสู่ระบบ)" value={values.email} />
            <Row label="ชื่อย่อ" value={values.initials} />
          </dl>
          <p className="mt-2 text-xs text-muted-foreground">อีเมล ชื่อย่อ และบทบาท แก้ไขโดย Management ในหน้าตั้งค่า</p>
          <div className="mt-5 grid gap-2">
            <Button className="h-11 sm:h-9" onClick={() => setEditing(true)}>
              <Pencil className="size-4" aria-hidden /> แก้ไขข้อมูล
            </Button>
            <Button asChild variant="outline" className="h-11 sm:h-9">
              <Link href="/profile/password">
                <KeyRound className="size-4" aria-hidden /> เปลี่ยนรหัสผ่าน
              </Link>
            </Button>
          </div>
        </>
      )}
    </Panel>
  );
}

export function NotificationTypesForm({ types }: { types: { value: string; label: string; on: boolean }[] }) {
  const { state, pending, formProps } = useFormAction(saveNotificationTypesAction);
  useEffect(() => {
    if (state.ok) toast.success("บันทึกการแจ้งเตือนแล้ว");
  }, [state]);
  return (
    <Panel title="แจ้งเตือนที่อยากรับ" description="มีผลกับแจ้งเตือนใหม่ รายการเดิมยังอยู่">
      <form {...formProps}>
        <ul className="mb-4">
          {types.map((t) => (
            <li key={t.value}>
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm sm:min-h-9">
                <Checkbox name="types" value={t.value} defaultChecked={t.on} /> {t.label}
              </label>
            </li>
          ))}
        </ul>
        <Button type="submit" variant="outline" className="h-11 w-full sm:h-9" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} บันทึกการแจ้งเตือน
        </Button>
      </form>
    </Panel>
  );
}
