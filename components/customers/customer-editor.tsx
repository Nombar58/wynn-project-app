"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { deleteCustomerAction, saveCustomerAction } from "@/app/(app)/customers/actions";
import { ConfirmDelete } from "@/components/jobs/job-editors";
import { Field } from "@/components/shell/form-fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "@/lib/validation/common";

export type CustomerValues = {
  id?: string;
  name: string;
  taxId: string;
  industry: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  note: string;
};

const blank: CustomerValues = { name: "", taxId: "", industry: "", contactName: "", phone: "", email: "", address: "", note: "" };

function CustomerForm({ values, industries, close }: { values: CustomerValues; industries: string[]; close: () => void }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveCustomerAction, {});
  const router = useRouter();
  useEffect(() => {
    if (!state.ok) return;
    close();
    toast.success("บันทึกข้อมูลลูกค้าแล้ว");
    if (!values.id && state.id) router.push(`/customers/${state.id}`);
    else router.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{values.id ? "แก้ไขข้อมูลลูกค้า" : "เพิ่มลูกค้าใหม่"}</DialogTitle>
        <DialogDescription>ข้อมูลติดต่อและรายละเอียดลูกค้า ใช้ร่วมกันทุกบริษัทในกลุ่ม</DialogDescription>
      </DialogHeader>
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="ชื่อลูกค้า" name="name" error={e.name} className="sm:col-span-2">
          <Input id="name" name="name" defaultValue={values.name} required maxLength={190} autoFocus aria-invalid={!!e.name} />
        </Field>
        <Field label="เลขประจำตัวผู้เสียภาษี" name="taxId" error={e.taxId}>
          <Input id="taxId" name="taxId" defaultValue={values.taxId} maxLength={20} inputMode="numeric" />
        </Field>
        <Field label="ประเภทธุรกิจ" name="industry" error={e.industry} hint="ใช้จัดกลุ่มในหน้าวิเคราะห์">
          <Input id="industry" name="industry" list="c-industries" defaultValue={values.industry} maxLength={100} />
          <datalist id="c-industries">
            {industries.map((i) => (
              <option key={i} value={i} />
            ))}
          </datalist>
        </Field>
        <Field label="ผู้ติดต่อ" name="contactName" error={e.contactName}>
          <Input id="contactName" name="contactName" defaultValue={values.contactName} maxLength={190} />
        </Field>
        <Field label="โทรศัพท์" name="phone" error={e.phone}>
          <Input id="phone" name="phone" type="tel" defaultValue={values.phone} maxLength={50} />
        </Field>
        <Field label="อีเมล" name="email" error={e.email} className="sm:col-span-2">
          <Input id="email" name="email" type="email" defaultValue={values.email} maxLength={190} aria-invalid={!!e.email} />
        </Field>
        <Field label="ที่อยู่" name="address" error={e.address} className="sm:col-span-2">
          <Textarea id="address" name="address" rows={2} maxLength={1000} defaultValue={values.address} />
        </Field>
        <Field label="หมายเหตุ" name="note" error={e.note} className="sm:col-span-2">
          <Textarea id="note" name="note" rows={2} maxLength={1000} defaultValue={values.note} />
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

export function CustomerDialog({ values, industries, edit = false }: { values?: CustomerValues; industries: string[]; edit?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {edit ? (
          <Button variant="outline" className="h-9">
            <Pencil className="size-4" aria-hidden /> แก้ไขข้อมูล
          </Button>
        ) : (
          <Button className="h-9">
            <Plus className="size-4" aria-hidden /> ลูกค้าใหม่
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">{open && <CustomerForm values={values ?? blank} industries={industries} close={() => setOpen(false)} />}</DialogContent>
    </Dialog>
  );
}

export function DeleteCustomerButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  return (
    <ConfirmDelete
      label="ลบ"
      description={`ลบลูกค้า “${name}” ได้เฉพาะเมื่อยังไม่มีงาน ใบเสนอราคา หรือปัญหาผูกอยู่`}
      onConfirm={async () => {
        const r = await deleteCustomerAction(id);
        if (r.ok) {
          toast.success("ลบลูกค้าแล้ว");
          router.push("/customers");
        }
        return r;
      }}
    />
  );
}
