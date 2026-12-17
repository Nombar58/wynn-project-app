"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, BriefcaseBusiness, Building2, CornerDownLeft, FileText, Loader2, Search, UserRound, type LucideIcon } from "lucide-react";
import { searchAction } from "@/app/(app)/shell-actions";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { SearchGroup, SearchHit } from "@/lib/search/service";
import { cn } from "@/lib/utils";
import { NAV } from "./nav";

type Row = { key: string; group: SearchGroup | "pages"; title: string; subtitle?: string; href: string; icon: LucideIcon };

const GROUPS: { id: Row["group"]; label: string; icon: LucideIcon }[] = [
  { id: "pages", label: "เมนู", icon: Search },
  { id: "jobs", label: "งาน / Orders", icon: BriefcaseBusiness },
  { id: "customers", label: "ลูกค้า", icon: Building2 },
  { id: "quotations", label: "ใบเสนอราคา", icon: FileText },
  { id: "issues", label: "ปัญหา & Action", icon: AlertTriangle },
  { id: "people", label: "Sale Engineer", icon: UserRound },
];
const iconOf = (g: Row["group"]) => GROUPS.find((x) => x.id === g)!.icon;

/** Ctrl/⌘+K command-style search over everything the viewer is allowed to see. */
export function GlobalSearch({ isMgmt }: { isMgmt: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searched, setSearched] = useState("");
  const [active, setActive] = useState(0);
  const [pending, start] = useTransition();
  const listRef = useRef<HTMLDivElement>(null);
  const seq = useRef(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t?.closest("input, textarea, select, [contenteditable=true]");
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") || (e.key === "/" && !typing)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // debounced server search; stale responses are dropped
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setHits([]);
      setSearched("");
      return;
    }
    const id = ++seq.current;
    const t = setTimeout(() => {
      start(async () => {
        const res = await searchAction(term);
        if (id === seq.current) {
          setHits(res);
          setSearched(term);
        }
      });
    }, 220);
    return () => clearTimeout(t);
  }, [q]);

  const rows: Row[] = useMemo(() => {
    const term = q.trim().toLowerCase();
    const pages: Row[] = term
      ? NAV.flatMap((g) => g.items)
          .filter((i) => (!i.managementOnly || isMgmt) && i.label.toLowerCase().includes(term))
          .map((i) => ({ key: `p:${i.href}`, group: "pages" as const, title: i.label, subtitle: "ไปที่หน้า", href: i.href, icon: i.icon }))
      : NAV.flatMap((g) => g.items)
          .filter((i) => !i.managementOnly || isMgmt)
          .map((i) => ({ key: `p:${i.href}`, group: "pages" as const, title: i.label, href: i.href, icon: i.icon }));
    const data: Row[] = hits.map((h) => ({ key: `${h.group}:${h.id}`, group: h.group, title: h.title, subtitle: h.subtitle, href: h.href, icon: iconOf(h.group) }));
    return [...pages, ...data];
  }, [q, hits, isMgmt]);

  useEffect(() => setActive(0), [rows]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const go = (r: Row | undefined) => {
    if (!r) return;
    setOpen(false);
    router.push(r.href);
  };
  const onOpenChange = (o: boolean) => {
    setOpen(o);
    if (!o) {
      setQ("");
      setHits([]);
    }
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(rows.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      go(rows[active]);
    }
  };

  const term = q.trim();
  const noData = term.length >= 2 && !pending && searched === term && hits.length === 0;
  let idx = -1;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="ค้นหา (Ctrl+K)"
        className="flex h-9 items-center gap-2 rounded-lg border bg-background px-2.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:w-64 md:w-80"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="hidden flex-1 text-left sm:inline">ค้นหางาน ลูกค้า ใบเสนอราคา…</span>
        <kbd className="hidden rounded border bg-muted px-1.5 font-sans text-[10px] font-medium sm:inline">Ctrl K</kbd>
      </button>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent showCloseButton={false} className="top-[12%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl">
          <DialogTitle className="sr-only">ค้นหา</DialogTitle>
          <DialogDescription className="sr-only">ค้นหางาน ลูกค้า ใบเสนอราคา ปัญหา และเมนู ตามสิทธิ์ของคุณ</DialogDescription>
          <div className="flex items-center gap-2 border-b px-3">
            {pending ? <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" aria-hidden /> : <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="พิมพ์เลข PO ชื่องาน ลูกค้า ผู้ติดต่อ…"
              aria-label="คำค้นหา"
              role="combobox"
              aria-expanded
              aria-controls="gs-list"
              aria-activedescendant={rows[active] ? `gs-${active}` : undefined}
              className="h-12 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
            />
            <kbd className="rounded border bg-muted px-1.5 text-[10px] text-muted-foreground">Esc</kbd>
          </div>
          <div ref={listRef} id="gs-list" role="listbox" aria-label="ผลการค้นหา" className="max-h-[min(60vh,460px)] overflow-y-auto p-2">
            {GROUPS.map((g) => {
              const items = rows.filter((r) => r.group === g.id);
              if (!items.length) return null;
              return (
                <div key={g.id} role="group" aria-label={g.label} className="mb-1">
                  <div className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground">{g.label}</div>
                  {items.map((r) => {
                    idx++;
                    const i = idx;
                    const on = i === active;
                    return (
                      <div
                        key={r.key}
                        id={`gs-${i}`}
                        data-idx={i}
                        role="option"
                        aria-selected={on}
                        onMouseMove={() => setActive(i)}
                        onClick={() => go(r)}
                        className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm", on && "bg-accent")}
                      >
                        <r.icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">{r.title}</div>
                          {r.subtitle && <div className="truncate text-xs text-muted-foreground">{r.subtitle}</div>}
                        </div>
                        {on && <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />}
                      </div>
                    );
                  })}
                </div>
              );
            })}
            {term.length === 1 && <p className="px-2 py-6 text-center text-sm text-muted-foreground">พิมพ์อย่างน้อย 2 ตัวอักษร</p>}
            {noData && <p className="px-2 py-6 text-center text-sm text-muted-foreground">ไม่พบ “{term}” ในรายการที่คุณมีสิทธิ์เห็น</p>}
          </div>
          <div className="flex items-center gap-3 border-t px-3 py-2 text-[11px] text-muted-foreground">
            <span>↑↓ เลือก</span>
            <span>Enter เปิด</span>
            <span className="ml-auto">ผลลัพธ์แสดงตามสิทธิ์ของคุณ · สูงสุด 6 รายการต่อหมวด</span>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
