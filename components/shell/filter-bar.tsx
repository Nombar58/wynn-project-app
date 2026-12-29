"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Field, NativeSelect } from "@/components/shell/form-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

/**
 * `defaultValue`: what the page shows with no parameter, when that isn't "everything". Its options must then include their own "all".
 * `sheetOnly`: only in the phone sheet and not counted as a filter (sorting, which larger screens do from the table header).
 */
export type FilterDef = { name: string; label: string; options: { value: string; label: string }[]; defaultValue?: string; sheetOnly?: boolean };

/** `chips`: parameters set from elsewhere (a link), shown as removable. `keep`: parameters that "clear" leaves alone, besides `as`. */
export function FilterBar({ filters, searchPlaceholder = "ค้นหา…", chips = [], keep = [] }: { filters: FilterDef[]; searchPlaceholder?: string; chips?: { name: string; label: string }[]; keep?: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});

  const push = (mut: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(params.toString());
    mut(p);
    p.delete("page");
    router.push(`${pathname}${p.size ? `?${p}` : ""}`, { scroll: false });
  };
  const fallback = (f: FilterDef) => f.defaultValue ?? "all";
  const set = (p: URLSearchParams, f: FilterDef, v: string) => (v === fallback(f) ? p.delete(f.name) : p.set(f.name, v));

  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get("q") ?? "") !== q) push((p) => (q ? p.set("q", q) : p.delete("q")));
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const real = filters.filter((f) => !f.sheetOnly);
  const chosen = real.filter((f) => params.get(f.name));
  const active = chosen.length > 0 || chips.length > 0 || !!params.get("q");
  const clear = () => {
    setQ("");
    const kept = new URLSearchParams();
    for (const k of ["as", "sort", ...keep]) if (params.get(k)) kept.set(k, params.get(k)!);
    router.push(`${pathname}${kept.size ? `?${kept}` : ""}`, { scroll: false });
  };
  const chip = (name: string, text: string) => (
    <li key={name}>
      <button
        type="button"
        onClick={() => push((p) => p.delete(name))}
        aria-label={`เอาตัวกรอง ${text} ออก`}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border bg-card pr-2.5 pl-3 text-xs sm:min-h-9 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {text} <X className="size-3.5 text-muted-foreground" aria-hidden />
      </button>
    </li>
  );

  return (
    <div className="mb-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:min-w-[220px] md:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder} className="h-9 pl-8" aria-label="ค้นหา" />
        </div>
        <Sheet
          open={open}
          onOpenChange={(o) => {
            if (o) setDraft(Object.fromEntries(filters.map((f) => [f.name, params.get(f.name) ?? fallback(f)])));
            setOpen(o);
          }}
        >
          <SheetTrigger asChild>
            <Button variant="outline" className="h-9 md:hidden">
              <SlidersHorizontal className="size-4" aria-hidden /> ตัวกรอง{chosen.length > 0 && ` (${chosen.length})`}
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="max-h-[85dvh] gap-0 rounded-t-2xl">
            <SheetHeader>
              <SheetTitle>ตัวกรอง</SheetTitle>
              <SheetDescription className="sr-only">เลือกตัวกรองแล้วกดแสดงผล</SheetDescription>
            </SheetHeader>
            <form
              className="flex min-h-0 flex-1 flex-col"
              onSubmit={(e) => {
                e.preventDefault();
                setOpen(false);
                push((p) => filters.forEach((f) => set(p, f, draft[f.name])));
              }}
            >
              <div className="min-h-0 space-y-3 overflow-y-auto px-4">
                {filters.map((f) => (
                  <Field key={f.name} label={f.label} name={`filter-${f.name}`}>
                    <NativeSelect id={`filter-${f.name}`} value={draft[f.name] ?? fallback(f)} onChange={(e) => setDraft({ ...draft, [f.name]: e.target.value })}>
                      {!f.defaultValue && <option value="all">ทั้งหมด</option>}
                      {f.options.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </NativeSelect>
                  </Field>
                ))}
              </div>
              <SheetFooter className="grid grid-cols-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                <Button type="button" variant="outline" onClick={() => setDraft({ ...draft, ...Object.fromEntries(real.map((f) => [f.name, fallback(f)])) })}>
                  ล้าง
                </Button>
                <Button type="submit">แสดงผล</Button>
              </SheetFooter>
            </form>
          </SheetContent>
        </Sheet>
        <div className="hidden flex-wrap items-center gap-2 md:flex">
          {real.map((f) => (
            <Select key={f.name} value={params.get(f.name) ?? fallback(f)} onValueChange={(v) => push((p) => set(p, f, v))}>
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
            <Button variant="ghost" size="sm" className="h-9" onClick={clear}>
              <X className="size-4" aria-hidden /> ล้างตัวกรอง
            </Button>
          )}
        </div>
      </div>
      {chips.length > 0 && <ul className="flex flex-wrap gap-2">{chips.map((c) => chip(c.name, c.label))}</ul>}
      {chosen.length > 0 && (
        <ul className="flex flex-wrap gap-2 md:hidden" aria-label="ตัวกรองที่เลือก">
          {chosen.map((f) => chip(f.name, `${f.label}: ${f.options.find((o) => o.value === params.get(f.name))?.label ?? params.get(f.name)}`))}
        </ul>
      )}
    </div>
  );
}
