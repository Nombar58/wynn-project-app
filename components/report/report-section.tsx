"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Always open on larger screens and on paper. On phones: the topic with its summary, the wide table on tap. */
export function ReportSection({ n, title, summary, children }: { n: string; title: string; summary: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="mb-3 break-inside-avoid rounded-xl border p-3 md:mb-6 md:rounded-none md:border-0 md:p-0 print:mb-6 print:rounded-none print:border-0 print:p-0">
      <h2 className="text-sm font-semibold text-primary md:mb-2 print:mb-2">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-11 w-full items-center gap-2 text-left md:hidden print:hidden">
          <span className="min-w-0 flex-1">
            {n}. {title}
            <span className="mt-0.5 block text-xs font-normal text-foreground">{summary}</span>
          </span>
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
        </button>
        <span className="hidden md:inline print:inline">
          {n}. {title}
        </span>
      </h2>
      <div className={cn("mt-3 md:mt-0 md:block print:mt-0 print:block", !open && "hidden")}>{children}</div>
    </section>
  );
}
