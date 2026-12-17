"use client";

import { useTransition } from "react";
import { CheckCheck } from "lucide-react";
import { markAllRead } from "@/app/(app)/shell-actions";
import { Button } from "@/components/ui/button";

export function MarkAllReadButton() {
  const [pending, start] = useTransition();
  return (
    <Button variant="outline" className="h-9" disabled={pending} onClick={() => start(() => markAllRead())}>
      <CheckCheck className="size-4" aria-hidden /> อ่านทั้งหมด
    </Button>
  );
}
