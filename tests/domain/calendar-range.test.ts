import { describe, expect, it } from "vitest";
import { calendarRange, daysOf, parseDay, parseView, shiftDay } from "@/lib/calendar/range";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const iso = (x: Date) => x.toISOString().slice(0, 10);

describe("calendar range", () => {
  it("covers one day, a Monday-first week and whole month weeks", () => {
    const r = (v: "day" | "week" | "month", s: string) => Object.values(calendarRange(v, d(s))).map(iso);
    expect(r("day", "2026-12-29")).toEqual(["2026-12-29", "2026-12-30"]);
    expect(r("week", "2026-12-29")).toEqual(["2026-12-28", "2027-01-04"]); // week over the new year
    expect(r("week", "2027-01-03")).toEqual(["2026-12-28", "2027-01-04"]); // Sunday closes the week
    expect(r("month", "2027-01-15")).toEqual(["2026-12-28", "2027-02-01"]);
    expect(daysOf(calendarRange("month", d("2027-01-15")))).toHaveLength(35);
  });

  it("moves by view and never skips a short month", () => {
    expect(iso(shiftDay("day", d("2026-12-31"), 1))).toBe("2027-01-01");
    expect(iso(shiftDay("week", d("2026-12-29"), -1))).toBe("2026-12-22");
    expect(iso(shiftDay("month", d("2027-01-31"), 1))).toBe("2027-02-01");
  });

  it("falls back on bad URL values", () => {
    const today = d("2026-12-29");
    for (const bad of ["", "abc", "2026-13-40", "2026-02-30", "99999-01-01", "0001-01-01"]) expect(parseDay(bad, today)).toEqual(today);
    expect(parseDay("2027-02-03", today)).toEqual(d("2027-02-03"));
    expect(parseView("year")).toBe("month");
    expect(parseView("week")).toBe("week");
  });
});
