export type CalendarView = "day" | "week" | "month";
export type Range = { from: Date; to: Date };

const DAY = 86_400_000;

export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);
const mondayOf = (d: Date) => addDays(d, -((d.getUTCDay() + 6) % 7));

export const parseView = (v: string): CalendarView => (v === "day" || v === "week" ? v : "month");

/** A real yyyy-mm-dd between 2000 and 2100, otherwise `fallback`. */
export function parseDay(v: string, fallback: Date): Date {
  if (!/^2[01]\d\d-\d\d-\d\d$/.test(v)) return fallback;
  const d = new Date(`${v}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || isoDay(d) !== v || d.getUTCFullYear() > 2100 ? fallback : d;
}

/** First day shown and the day after the last; weeks start on Monday and a month is padded to whole weeks. */
export function calendarRange(view: CalendarView, day: Date): Range {
  if (view === "day") return { from: day, to: addDays(day, 1) };
  if (view === "week") return { from: mondayOf(day), to: addDays(mondayOf(day), 7) };
  const last = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0));
  return { from: mondayOf(new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1))), to: addDays(mondayOf(last), 7) };
}

/** The previous (-1) or next (1) day, week or month. */
export function shiftDay(view: CalendarView, day: Date, by: 1 | -1): Date {
  if (view === "month") return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + by, 1));
  return addDays(day, by * (view === "week" ? 7 : 1));
}

export const daysOf = ({ from, to }: Range): Date[] => Array.from({ length: (to.getTime() - from.getTime()) / DAY }, (_, i) => addDays(from, i));
