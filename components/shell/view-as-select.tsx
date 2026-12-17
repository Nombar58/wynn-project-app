"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Eye } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function ViewAsSelect({ engineers, value }: { engineers: { id: string; name: string; initials: string }[]; value: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <Select
      value={value ?? "all"}
      onValueChange={(v) => {
        const p = new URLSearchParams(params.toString());
        if (v === "all") p.delete("as");
        else p.set("as", v);
        router.push(`${pathname}${p.size ? `?${p}` : ""}`);
      }}
    >
      <SelectTrigger className="h-9 w-[220px]" aria-label="ดูมุมมองของ">
        <Eye className="size-4 text-muted-foreground" aria-hidden />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">ภาพรวมทั้งหมด</SelectItem>
        {engineers.map((e) => (
          <SelectItem key={e.id} value={e.id}>
            {e.initials} · {e.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
