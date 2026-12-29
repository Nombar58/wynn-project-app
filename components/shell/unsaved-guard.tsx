"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Button } from "@/components/ui/button";
import { DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DIRTY_FORM, onAskLeave } from "@/lib/unsaved";

type Nav = { currentEntry?: { index: number } | null };
const historyIndex = () => (window as unknown as { navigation?: Nav }).navigation?.currentEntry?.index;

/** Asks before unsaved input is lost: links, the browser's back button, closing the tab, and (through Dialog) closing a form dialog. */
export function UnsavedGuard() {
  const router = useRouter();
  const [leave, setLeave] = useState<{ go: () => void } | null>(null);

  useEffect(() => {
    const dirty = () => !!document.querySelector(DIRTY_FORM);
    const clean = () => document.querySelectorAll<HTMLFormElement>(DIRTY_FORM).forEach((f) => delete f.dataset.dirty);
    let index = historyIndex();
    let restoring = false;

    const onUnload = (e: BeforeUnloadEvent) => {
      if (dirty()) e.preventDefault();
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === "_blank" || a.origin !== location.origin || !dirty()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const href = a.pathname + a.search + a.hash;
      setLeave({ go: () => (clean(), router.push(href)) });
    };
    // Back has already changed the address when popstate fires, so step forward again and ask.
    const onPop = (e: PopStateEvent) => {
      if (restoring) {
        restoring = false;
        e.stopImmediatePropagation();
        return;
      }
      const now = historyIndex();
      const delta = index != null && now != null ? index - now : 1;
      if (!dirty() || delta === 0) {
        index = now;
        return;
      }
      e.stopImmediatePropagation();
      restoring = true;
      history.go(delta);
      setLeave({ go: () => (clean(), history.go(-delta)) });
    };
    const onChange = () => (index = historyIndex());

    const off = onAskLeave((go) => setLeave({ go }));
    window.addEventListener("beforeunload", onUnload);
    window.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop, true);
    window.addEventListener("input", onChange, true);
    return () => {
      off();
      window.removeEventListener("beforeunload", onUnload);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop, true);
      window.removeEventListener("input", onChange, true);
    };
  }, [router]);

  return (
    <DialogPrimitive.Root open={!!leave} onOpenChange={(o) => !o && setLeave(null)}>
      <DialogContent showCloseButton={false} role="alertdialog">
        <DialogHeader>
          <DialogTitle>ยังไม่ได้บันทึก</DialogTitle>
          <DialogDescription>ถ้าออกตอนนี้ ข้อมูลที่แก้ไขไว้จะหายไป</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="destructive"
            onClick={() => {
              setLeave(null);
              leave?.go();
            }}
          >
            ออกโดยไม่บันทึก
          </Button>
          <Button onClick={() => setLeave(null)}>กลับไปแก้ไขต่อ</Button>
        </DialogFooter>
      </DialogContent>
    </DialogPrimitive.Root>
  );
}
