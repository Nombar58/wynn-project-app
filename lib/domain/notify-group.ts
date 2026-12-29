import { fmtDate } from "@/lib/format";

const DAY = 86_400_000;
const BKK = 7 * 3_600_000;

/** Groups newest-first rows by the Bangkok calendar day they were created. `today` is that day's UTC midnight. */
export function groupByDay<T extends { createdAt: Date }>(items: T[], today: Date): { key: string; label: string; items: T[] }[] {
  const out: { key: string; label: string; items: T[] }[] = [];
  for (const i of items) {
    const day = new Date(Math.floor((i.createdAt.getTime() + BKK) / DAY) * DAY);
    const key = day.toISOString().slice(0, 10);
    let g = out.find((x) => x.key === key);
    if (!g) {
      const ago = (today.getTime() - day.getTime()) / DAY;
      out.push((g = { key, label: ago === 0 ? "วันนี้" : ago === 1 ? "เมื่อวาน" : fmtDate(day), items: [] }));
    }
    g.items.push(i);
  }
  return out;
}
