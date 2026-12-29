"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { deleteProductGroupAction, saveProductGroupAction } from "@/app/(app)/settings/actions";
import { ConfirmDelete } from "@/components/jobs/job-editors";
import { Field } from "@/components/shell/form-fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ActionState } from "@/lib/validation/common";

function GroupForm({ id, name, close }: { id?: string; name: string; close: () => void }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveProductGroupAction, {});
  const router = useRouter();
  useEffect(() => {
    if (!state.ok) return;
    close();
    toast.success("บันทึกกลุ่มสินค้าแล้ว");
    router.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return (
    <form action={action} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{id ? "เปลี่ยนชื่อกลุ่มสินค้า" : "เพิ่มกลุ่มสินค้า"}</DialogTitle>
        <DialogDescription>{id ? "งานเดิมในกลุ่มนี้จะแสดงชื่อใหม่" : "เลือกกลุ่มนี้ได้ในฟอร์มงานทันที"}</DialogDescription>
      </DialogHeader>
      {id && <input type="hidden" name="id" value={id} />}
      <Field label="ชื่อกลุ่ม" name="name" error={state.fieldErrors?.name}>
        <Input id="name" name="name" defaultValue={name} required maxLength={100} autoFocus />
      </Field>
      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <DialogFooter>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} บันทึก
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ProductGroupDialog({ id, name = "" }: { id?: string; name?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {id ? (
          <Button variant="ghost" size="icon" className="size-8" aria-label={`เปลี่ยนชื่อ ${name}`}>
            <Pencil className="size-4" aria-hidden />
          </Button>
        ) : (
          <Button className="h-9">
            <Plus className="size-4" aria-hidden /> เพิ่มกลุ่ม
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>{open && <GroupForm id={id} name={name} close={() => setOpen(false)} />}</DialogContent>
    </Dialog>
  );
}

export function ProductGroupActions({ id, name, canDelete }: { id: string; name: string; canDelete: boolean }) {
  const router = useRouter();
  return (
    <div className="flex items-center gap-1">
      <ProductGroupDialog id={id} name={name} />
      {canDelete && (
        <ConfirmDelete
          label="ลบ"
          description={`ลบกลุ่มสินค้า “${name}”`}
          onConfirm={async () => {
            const r = await deleteProductGroupAction(id);
            if (r.ok) {
              toast.success("ลบกลุ่มสินค้าแล้ว");
              router.refresh();
            }
            return r;
          }}
        />
      )}
    </div>
  );
}
