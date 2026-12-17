import { cn } from "@/lib/utils";

/** reui-style tick meter: `segments` ticks, filled up to `ratio`, colored by tone thresholds. */
export function SegmentMeter({ ratio, segments = 36, label }: { ratio: number; segments?: number; label: string }) {
  const filled = Math.round(Math.max(0, Math.min(1, ratio)) * segments);
  const color = ratio >= 1 ? "bg-success" : ratio >= 0.5 ? "bg-warning" : "bg-danger";
  return (
    <div className="flex h-6 items-end gap-[3px]" role="img" aria-label={label}>
      {Array.from({ length: segments }, (_, i) => (
        <span key={i} className={cn("h-full flex-1 rounded-full", i < filled ? color : "bg-muted")} />
      ))}
    </div>
  );
}
