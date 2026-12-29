"use client";

import { useEffect, useRef } from "react";

/** Scroll area that opens with `[data-today]` in view, a third of the way in. */
export function ScrollToToday({ offset, className, children }: { offset: number; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current, mark = el?.querySelector<HTMLElement>("[data-today]");
    if (!el || !mark) return;
    const x = mark.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft;
    el.scrollLeft = x - offset - (el.clientWidth - offset) / 3;
  }, [offset]);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
