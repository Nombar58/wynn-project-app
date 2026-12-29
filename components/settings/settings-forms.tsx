"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { KeyRound, Loader2, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { changePasswordAction, resetPasswordAction, saveTargetsAction, saveUserAction } from "@/app/(app)/settings/actions";
import { ConfirmDialog } from "@/components/shell/confirm-dialog";
import { Field, NativeSelect } from "@/components/shell/form-fields";
import { PasswordInput } from "@/components/shell/password-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useFormAction } from "@/lib/use-form-action";
import { cn } from "@/lib/utils";

export function SettingsTabs() {
  const pathname = usePathname();
  const tabs = [
    { href: "/settings/users", label: "ผู้ใช้ & สิทธิ์" },
    { href: "/settings/targets", label: "เป้าหมายยอดขาย" },
    { href: "/settings/products", label: "กลุ่มสินค้า" },
  ];
  return (
    <nav className="mb-4 flex gap-1 border-b" aria-label="ตั้งค่า">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={pathname === t.href ? "page" : undefined}
          className={cn("-mb-px border-b-2 px-3 py-2 text-sm", pathname === t.href ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground")}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export type UserValues = { id?: string; name: string; initials: string; email: string; role: string; active: boolean };

function UserForm({ values, close }: { values: UserValues; close: () => void }) {
  const { state, pending, formProps } = useFormAction(saveUserAction);
  const router = useRouter();
  useEffect(() => {
    if (state.ok) {
      close();
      toast.success(values.id ? "บันทึกผู้ใช้แล้ว" : "สร้างผู้ใช้แล้ว (รหัสผ่านเริ่มต้น changeme123)");
      router.refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const e = state.fieldErrors ?? {};
  return (
    <form {...formProps} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{values.id ? "แก้ไขผู้ใช้" : "เพิ่มผู้ใช้"}</DialogTitle>
        <DialogDescription>{values.id ? "เปลี่ยนชื่อ อีเมล หรือสิทธิ์" : "ผู้ใช้ใหม่จะต้องเปลี่ยนรหัสผ่านเมื่อเข้าสู่ระบบครั้งแรก"}</DialogDescription>
      </DialogHeader>
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="ชื่อ" name="name" error={e.name}>
          <Input id="name" name="name" defaultValue={values.name} required autoFocus />
        </Field>
        <Field label="ชื่อย่อ (เช่น PT)" name="initials" error={e.initials}>
          <Input id="initials" name="initials" defaultValue={values.initials} required maxLength={10} />
        </Field>
        <Field label="อีเมล (ใช้เข้าสู่ระบบ)" name="email" error={e.email}>
          <Input id="email" name="email" type="email" defaultValue={values.email} required />
        </Field>
        <Field label="Role" name="role">
          <NativeSelect id="role" name="role" defaultValue={values.role}>
            <option value="SALE_ENGINEER">Sale Engineer</option>
            <option value="MANAGEMENT">Management</option>
          </NativeSelect>
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox name="active" defaultChecked={values.active} /> เปิดใช้งาน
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

export function UserDialog({ values, trigger }: { values?: UserValues; trigger?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button className="h-9">
            <Plus className="size-4" aria-hidden /> เพิ่มผู้ใช้
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>{open && <UserForm values={values ?? { name: "", initials: "", email: "", role: "SALE_ENGINEER", active: true }} close={() => setOpen(false)} />}</DialogContent>
    </Dialog>
  );
}

export function UserRowActions({ values }: { values: UserValues }) {
  return (
    <div className="flex justify-end gap-1">
      <UserDialog
        values={values}
        trigger={
          <Button variant="ghost" size="icon" className="size-8" aria-label="แก้ไข">
            <Pencil className="size-4" aria-hidden />
          </Button>
        }
      />
      <ConfirmDialog
        title={`รีเซ็ตรหัสผ่านของ ${values.initials} · ${values.name}?`}
        description="รหัสผ่านเดิมจะใช้ไม่ได้ทันที และผู้ใช้ต้องตั้งรหัสใหม่เมื่อเข้าสู่ระบบครั้งถัดไป รหัสชั่วคราวจะแสดงหลังรีเซ็ต"
        confirmLabel="รีเซ็ตรหัสผ่าน"
        destructive
        trigger={
          <Button variant="ghost" size="icon" className="size-8" aria-label={`รีเซ็ตรหัสผ่านของ ${values.initials}`} title="รีเซ็ตรหัสผ่าน">
            <KeyRound className="size-4" aria-hidden />
          </Button>
        }
        onConfirm={async () => {
          const r = await resetPasswordAction(values.id!);
          if (r.ok) toast.success(`รีเซ็ตรหัสผ่านของ ${values.initials} เป็น changeme123 แล้ว`);
          return r;
        }}
      />
    </div>
  );
}

export function TargetsForm({ year, companies }: { year: number; companies: { id: string; name: string; amount: number | null; actual: number }[] }) {
  const { state, pending, formProps } = useFormAction(saveTargetsAction);
  useEffect(() => {
    if (state.ok) toast.success("บันทึกเป้าหมายแล้ว");
    if (state.error) toast.error(state.error);
  }, [state]);
  return (
    <form {...formProps} className="space-y-4">
      <input type="hidden" name="year" value={year} />
      <div className="divide-y rounded-2xl border bg-card">
        {companies.map((c) => (
          <div key={c.id} className="grid items-center gap-3 px-4 py-3 sm:grid-cols-[1fr_220px]">
            <div>
              <label htmlFor={`t-${c.id}`} className="text-sm font-medium">
                {c.name}
              </label>
              <div className="text-xs text-muted-foreground">ยอดขายปี {year}: ฿{c.actual.toLocaleString("en-US")}</div>
            </div>
            <Input id={`t-${c.id}`} name={`target:${c.id}`} type="number" min="0" step="1000" defaultValue={c.amount ?? ""} placeholder="เป้าทั้งปี (บาท)" />
          </div>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">เว้นว่าง = ไม่เปลี่ยน (เป้าหมายเดิมยังอยู่ ไม่ถูกลบ) ถ้าไม่ต้องการตั้งเป้า ให้ใส่ 0</p>
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} บันทึกเป้าหมาย
        </Button>
      </div>
    </form>
  );
}

export function PasswordForm({ next }: { next: string }) {
  const { state, pending, formProps } = useFormAction(changePasswordAction);
  const router = useRouter();
  useEffect(() => {
    if (state.ok) {
      toast.success("เปลี่ยนรหัสผ่านแล้ว");
      router.push(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const e = state.fieldErrors ?? {};
  return (
    <form {...formProps} className="space-y-4">
      <Field label="รหัสผ่านปัจจุบัน" name="current" error={e.current}>
        <PasswordInput id="current" name="current" autoComplete="current-password" required />
      </Field>
      <Field label="รหัสผ่านใหม่" name="next" hint="อย่างน้อย 8 ตัวอักษร">
        <PasswordInput id="next" name="next" autoComplete="new-password" minLength={8} required />
      </Field>
      <Field label="ยืนยันรหัสผ่านใหม่" name="confirm" error={e.confirm}>
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" required />
      </Field>
      {state.error && <p className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" className="h-11 w-full sm:h-9" disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} เปลี่ยนรหัสผ่าน
      </Button>
    </form>
  );
}
