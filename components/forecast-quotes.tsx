"use client";

import Link from "next/link";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { StatusPill } from "@/components/shell/ui";
import { formatThb } from "@/lib/domain/money";

export type ForecastQuote = { id: string; title: string; customer: string; value: number; probability: number; weighted: number; close: string; late: boolean };

/** The month's name as a button that lists the quotations counted in that month. */
export function MonthQuotes({ month, quotes }: { month: string; quotes: ForecastQuote[] }) {
  if (!quotes.length) return <>{month}</>;
  return (
    <Dialog>
      <DialogTrigger className="inline-flex min-h-11 items-center gap-1.5 rounded font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-0">
        {month} <span className="text-xs font-normal text-muted-foreground">{quotes.length} ใบ</span>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>ใบเสนอราคาที่นับใน {month}</DialogTitle>
          <DialogDescription>
            {quotes.length} ใบ · ถ่วงน้ำหนักรวม {formatThb(quotes.reduce((a, q) => a + q.weighted, 0))}
          </DialogDescription>
        </DialogHeader>
        <ul className="divide-y">
          {quotes.map((q) => (
            <li key={q.id}>
              <Link href={`/quotations?open=${q.id}`} className="block py-3 hover:bg-accent/50">
                <div className="flex items-start justify-between gap-3">
                  <span className="min-w-0 font-medium break-words">{q.title}</span>
                  <span className="shrink-0 font-semibold tabular-nums">{formatThb(q.weighted)}</span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>
                    {q.customer} · คาดปิด {q.close}
                  </span>
                  <span className="tabular-nums">
                    {formatThb(q.value)} × {q.probability}%
                  </span>
                </div>
                {q.late && (
                  <StatusPill tone="warn" className="mt-1">
                    เลยวันคาดปิด จึงนับในเดือนนี้
                  </StatusPill>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
