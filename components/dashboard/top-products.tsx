"use client";

import Link from "next/link";
import { useState } from "react";
import { ProgressBar } from "@/components/shell/ui";
import { rankProducts, type ProductSummary } from "@/lib/domain/metrics";
import { formatPct, formatThb } from "@/lib/domain/money";
import { cn } from "@/lib/utils";

/** Best-selling product groups, sortable by sales value or PO count. `query` is appended to the jobs link. */
export function TopProducts({ products, query }: { products: ProductSummary[]; query: string }) {
  const [by, setBy] = useState<"sales" | "jobs">("sales");
  const rows = rankProducts(products, by);
  const max = Math.max(1, ...rows.map((r) => r[by]));
  return (
    <>
      <div className="mb-3 inline-flex rounded-lg border p-0.5" role="group" aria-label="เรียงตาม">
        {([["sales", "ยอดขาย"], ["jobs", "จำนวน PO"]] as const).map(([v, label]) => (
          <button
            key={v}
            type="button"
            aria-pressed={by === v}
            onClick={() => setBy(v)}
            className={cn("min-h-11 rounded-md px-3 text-xs sm:min-h-7", by === v ? "bg-accent font-medium" : "text-muted-foreground hover:text-foreground")}
          >
            {label}
          </button>
        ))}
      </div>
      <ol className="gap-x-10 space-y-4 lg:columns-2 [&>li]:break-inside-avoid">
        {rows.map((r) => (
          <li key={r.id ?? "NONE"} className="flex items-start gap-3">
            <span className={cn("w-5 shrink-0 text-right text-sm tabular-nums", r.rank === 1 ? "font-semibold text-primary" : "text-muted-foreground")}>{r.rank ?? "–"}</span>
            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                <Link href={`/jobs?group=${r.id ?? "NONE"}${query}`} className="truncate font-medium hover:underline">
                  {r.name}
                </Link>
                <span className="shrink-0 tabular-nums">
                  {formatThb(r.sales, { compact: true })}
                  <span className="ml-2 text-xs text-muted-foreground">
                    {formatPct(r.share)} · {r.jobs} PO
                  </span>
                </span>
              </div>
              <ProgressBar value={(r[by] / max) * 100} tone={r.rank ? "info" : "neutral"} />
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
