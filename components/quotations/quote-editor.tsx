"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, MoreHorizontal, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { deleteQuoteAction, saveQuoteAction, setQuoteStatusAction } from "@/app/(app)/quotations/actions";
import { ConfirmDelete } from "@/components/shell/confirm-dialog";
import { Field, NativeSelect } from "@/components/shell/form-fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { todayInput } from "@/lib/format";
import { useFormAction } from "@/lib/use-form-action";

export type QuoteValues = {
  id?: string;
  companyId: string;
  customerName: string;
  ownerId: string;
  quoteNumber: string;
  title: string;
  value: string;
  quoteDate: string;
  expectedClose: string;
  probability: string;
  note: string;
};
type Opts = { companies: { id: string; name: string }[]; customers: string[]; engineers: { id: string; initials: string; name: string }[]; canAssign: boolean };

function QuoteForm({ values, opts, close }: { values: QuoteValues; opts: Opts; close: () => void }) {
  const { state, pending, formProps } = useFormAction(saveQuoteAction);
  const router = useRouter();
  useEffect(() => {
    if (state.ok) {
      close();
      toast.success("บันทึกใบเสนอราคาแล้ว");
      router.refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const e = state.fieldErrors ?? {};
  return (
    <form {...formProps} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{values.id ? "แก้ไขใบเสนอราคา" : "ใบเสนอราคาใหม่"}</DialogTitle>
        <DialogDescription>มูลค่า × % โอกาสปิด ใช้คำนวณ Forecast</DialogDescription>
      </DialogHeader>
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="ชื่องาน / รายการ" name="title" error={e.title} className="sm:col-span-2">
          <Input id="title" name="title" defaultValue={values.title} required autoFocus />
        </Field>
        <Field label="บริษัท" name="companyId" error={e.companyId}>
          <NativeSelect id="companyId" name="companyId" defaultValue={values.companyId} required>
            <option value="">เลือกบริษัท</option>
            {opts.companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="ลูกค้า" name="customerName" error={e.customerName}>
          <Input id="customerName" name="customerName" list="q-customers" defaultValue={values.customerName} required />
          <datalist id="q-customers">
            {opts.customers.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <Field label="เลขที่ใบเสนอราคา" name="quoteNumber">
          <Input id="quoteNumber" name="quoteNumber" defaultValue={values.quoteNumber} />
        </Field>
        <Field label="มูลค่า (บาท)" name="value" error={e.value}>
          <Input id="value" name="value" type="number" min="0" step="0.01" defaultValue={values.value} required />
        </Field>
        <Field label="วันที่เสนอราคา" name="quoteDate" error={e.quoteDate}>
          <Input id="quoteDate" name="quoteDate" type="date" defaultValue={values.quoteDate} />
        </Field>
        <Field label="คาดว่าจะปิด" name="expectedClose" error={e.expectedClose}>
          <Input id="expectedClose" name="expectedClose" type="date" defaultValue={values.expectedClose} />
        </Field>
        <Field label="% โอกาสปิดการขาย" name="probability" error={e.probability}>
          <Input id="probability" name="probability" type="number" min="0" max="100" step="5" defaultValue={values.probability} required />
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
        <Field label="สถานะการติดตาม" name="note" className="sm:col-span-2">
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

/** `trigger={null}`: no button, for a dialog that opens with the page. */
export function QuoteDialog({ values, opts, trigger, defaultOpen = false }: { values?: QuoteValues; opts: Opts; trigger?: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const blank: QuoteValues = { companyId: "", customerName: "", ownerId: "none", quoteNumber: "", title: "", value: "", quoteDate: todayInput(), expectedClose: "", probability: "50", note: "" };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger !== null && (
        <DialogTrigger asChild>
          {trigger ?? (
            <Button className="h-9">
              <Plus className="size-4" aria-hidden /> ใบเสนอราคาใหม่
            </Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-xl">{open && <QuoteForm values={values ?? blank} opts={opts} close={() => setOpen(false)} />}</DialogContent>
    </Dialog>
  );
}

export function QuoteRowActions({ values, opts, status }: { values: QuoteValues; opts: Opts; status: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (s: "OPEN" | "WON" | "LOST") =>
    start(async () => {
      const r = await setQuoteStatusAction(values.id!, s);
      if (r.error) return void toast.error(r.error);
      if (s === "WON" && r.id) {
        toast.success("สร้างงานจากใบเสนอราคาแล้ว");
        router.push(`/jobs/${r.id}/edit`);
      } else router.refresh();
    });
  return (
    <div className="flex items-center justify-end gap-1">
      <QuoteDialog
        values={values}
        opts={opts}
        trigger={
          <Button variant="ghost" size="icon" className="size-8" aria-label="แก้ไข">
            <Pencil className="size-4" aria-hidden />
          </Button>
        }
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-8" aria-label="เปลี่ยนสถานะ" disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <MoreHorizontal className="size-4" aria-hidden />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {status !== "WON" && (
            <DropdownMenuItem onSelect={() => set("WON")}>
              <Check className="size-4 text-success" aria-hidden /> ได้งาน → สร้าง Job
            </DropdownMenuItem>
          )}
          {status !== "LOST" && (
            <DropdownMenuItem onSelect={() => set("LOST")}>
              <X className="size-4 text-danger" aria-hidden /> ไม่ได้งาน
            </DropdownMenuItem>
          )}
          {status !== "OPEN" && <DropdownMenuItem onSelect={() => set("OPEN")}>กลับไปติดตาม</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDelete description={`ลบใบเสนอราคา “${values.title}”`} onConfirm={() => deleteQuoteAction(values.id!)} />
    </div>
  );
}
