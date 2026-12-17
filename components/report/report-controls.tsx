"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function MonthPicker({ value }: { value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor="month" className="text-sm">
        เดือน
      </Label>
      <Input
        id="month"
        type="month"
        className="h-9 w-44"
        defaultValue={value}
        onChange={(e) => {
          if (!e.target.value) return;
          const p = new URLSearchParams(params.toString());
          p.set("month", e.target.value);
          router.push(`${pathname}?${p}`);
        }}
      />
    </div>
  );
}

export function PrintButton() {
  return (
    <Button variant="outline" className="h-9" onClick={() => window.print()}>
      <Printer className="size-4" aria-hidden /> พิมพ์ / บันทึก PDF
    </Button>
  );
}
