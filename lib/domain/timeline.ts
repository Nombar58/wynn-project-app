/**
 * Months shown on the Timeline: 2 back to 4 ahead, widened to fit the jobs but never past 6 back / 9 ahead,
 * so one far-off date cannot squeeze the rest or push today out of view. Bars outside are clipped at the edge.
 */
export function timelineRange(items: { start: Date; due: Date }[], today: Date): { from: Date; to: Date } {
  const month = (d: Date, n = 0) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
  const min = month(today, -6), max = month(today, 9);
  let from = month(today, -2), to = month(today, 4);
  for (const i of items) {
    if (i.start < from) from = month(i.start) < min ? min : month(i.start);
    if (i.due >= to) to = month(i.due, 1) > max ? max : month(i.due, 1);
  }
  return { from, to };
}
