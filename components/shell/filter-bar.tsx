"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** `defaultValue`: what the page shows with no parameter, when that isn't "everything". Its options must then include their own "all". */
export type FilterDef = { name: string; label: string; options: { value: string; label: string }[]; defaultValue?: string };

export function FilterBar({ filters, searchPlaceholder = "ค้นหา…" }: { filters: FilterDef[]; searchPlaceholder?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  const push = (mut: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(params.toString());
    mut(p);
    p.delete("page");
    router.push(`${pathname}${p.size ? `?${p}` : ""}`);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get("q") ?? "") !== q) push((p) => (q ? p.set("q", q) : p.delete("q")));
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const active = filters.some((f) => params.get(f.name)) || !!params.get("q");

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder} className="h-9 pl-8" aria-label="ค้นหา" />
      </div>
      {filters.map((f) => (
        <Select key={f.name} value={params.get(f.name) ?? f.defaultValue ?? "all"} onValueChange={(v) => push((p) => (v === (f.defaultValue ?? "all") ? p.delete(f.name) : p.set(f.name, v)))}>
          <SelectTrigger className="h-9 w-auto min-w-[140px]" aria-label={f.label}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {!f.defaultValue && <SelectItem value="all">{f.label}: ทั้งหมด</SelectItem>}
            {f.options.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ))}
      {active && (
        <Button
          variant="ghost"
          size="sm"
          className="h-9"
          onClick={() => {
            setQ("");
            const keep = new URLSearchParams();
            const as = params.get("as");
            if (as) keep.set("as", as);
            router.push(`${pathname}${keep.size ? `?${keep}` : ""}`);
          }}
        >
          <X className="size-4" aria-hidden /> ล้างตัวกรอง
        </Button>
      )}
    </div>
  );
}
