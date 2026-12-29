"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Check, ChevronRight, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { setExpectedCloseAction, setQuoteStatusAction } from "@/app/(app)/quotations/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatThb } from "@/lib/domain/money";
import { todayInput } from "@/lib/format";

export type LateQuote = { id: string; title: string; customer: string; owner: string | null; value: number; close: string; closeLabel: string };

function Row({ q }: { q: LateQuote }) {
  const router = useRouter();
  const [date, setDate] = useState(q.close);
  const [pending, start] = useTransition();
  const status = (s: "WON" | "LOST") =>
    start(async () => {
      const r = await setQuoteStatusAction(q.id, s);
      if (r.error) return void toast.error(r.error);
      if (s === "WON" && r.id) {
        toast.success("สร้างงานจากใบเสนอราคาแล้ว");
        router.push(`/jobs/${r.id}/edit`);
      } else toast.success("ปิดเป็นไม่ได้งานแล้ว");
    });
  return (
    <li className="space-y-2 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-medium break-words">{q.title}</div>
          <div className="text-xs text-muted-foreground">
            {q.customer} {q.owner && `· ${q.owner}`} · <span className="text-warning">คาดปิด {q.closeLabel}</span>
          </div>
        </div>
        <span className="shrink-0 font-semibold tabular-nums">{formatThb(q.value)}</span>
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await setExpectedCloseAction(q.id, date);
            if (r.error) toast.error(r.fieldErrors?.expectedClose ?? r.error);
            else toast.success("เลื่อนวันคาดปิดแล้ว");
          });
        }}
      >
        <Input type="date" required min={todayInput()} value={date} onChange={(e) => setDate(e.target.value)} aria-label={`วันคาดปิดใหม่ของ ${q.title}`} className="h-9" />
        <Button type="submit" variant="outline" className="h-9" disabled={pending || date === q.close}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} เลื่อนวัน
        </Button>
      </form>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="h-9" disabled={pending} onClick={() => status("WON")}>
          <Check className="size-4 text-success" aria-hidden /> ได้งาน
        </Button>
        <Button type="button" variant="outline" className="h-9" disabled={pending} onClick={() => status("LOST")}>
          <X className="size-4 text-danger" aria-hidden /> ไม่ได้งาน
        </Button>
      </div>
    </li>
  );
}

export function LateQuotes({ quotes }: { quotes: LateQuote[] }) {
  return (
    <Dialog>
      <DialogTrigger className="mb-4 flex min-h-11 w-full items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-4 py-2 text-left text-sm font-medium text-warning hover:bg-warning/15 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
        <CalendarClock className="size-4 shrink-0" aria-hidden />
        <span className="flex-1">เลยวันคาดปิด {quotes.length} ใบ — กดเพื่อเลื่อนวันหรือปิดงาน</span>
        <ChevronRight className="size-4 shrink-0" aria-hidden />
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>ใบเสนอราคาเลยวันคาดปิด</DialogTitle>
          <DialogDescription>เลื่อนวันถ้ายังติดตามอยู่ หรือบอกผลเพื่อปิดใบเสนอราคา “ได้งาน” จะสร้างงานให้ทันที</DialogDescription>
        </DialogHeader>
        <ul className="divide-y">
          {quotes.map((q) => (
            <Row key={q.id} q={q} />
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
