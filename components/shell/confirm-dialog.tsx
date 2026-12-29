"use client";

import { useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { ActionState } from "@/lib/validation/common";

type Props = { title: string; description: string; confirmLabel: string; destructive?: boolean; onConfirm: () => Promise<ActionState | void> };

/** Give either a `trigger`, or `open` + `onOpenChange` when something else (such as a menu item) opens it. */
export function ConfirmDialog({ title, description, confirmLabel, destructive, onConfirm, trigger, ...control }: Props & { trigger?: React.ReactNode; open?: boolean; onOpenChange?: (o: boolean) => void }) {
  const [own, setOwn] = useState(false);
  const open = control.open ?? own, setOpen = control.onOpenChange ?? setOwn;
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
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
            variant={destructive ? "destructive" : "default"}
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await onConfirm();
                if (r && r.error) toast.error(r.error);
                else setOpen(false);
              })
            }
          >
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ConfirmDelete({ label, title = "ยืนยันการลบ", ...rest }: { label?: string; title?: string; description: string; onConfirm: () => Promise<ActionState | void> }) {
  return (
    <ConfirmDialog
      {...rest}
      title={title}
      confirmLabel="ลบ"
      destructive
      trigger={
        <Button variant={label ? "outline" : "ghost"} size={label ? "sm" : "icon"} className={label ? "text-danger" : "size-8 text-muted-foreground hover:text-danger"} aria-label={label ?? "ลบ"}>
          <Trash2 className="size-4" aria-hidden />
          {label}
        </Button>
      }
    />
  );
}
