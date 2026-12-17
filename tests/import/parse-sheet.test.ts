import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  normalizeCompany,
  normalizeCustomer,
  parseLedger,
  parseMeeting,
  parseSheetDate,
} from "@/lib/import/parse-sheet";

const read = (n: string) => readFileSync(path.join(__dirname, "../../data/seed", `${n}.csv`), "utf8");
const iso = (d: Date | null) => d?.toISOString().slice(0, 10);
const sum = (xs: { value: number }[]) => Math.round(xs.reduce((a, b) => a + b.value, 0) * 100) / 100;

describe("parseSheetDate", () => {
  it("reads every format in the sheet", () => {
    expect(iso(parseSheetDate("1/13/2026"))).toBe("2026-01-13");
    expect(iso(parseSheetDate("10/6/2026", { dayFirst: true }))).toBe("2026-06-10");
    expect(iso(parseSheetDate("18-Jun-26"))).toBe("2026-06-18");
    expect(iso(parseSheetDate("26/11/26"))).toBe("2026-11-26");
    expect(iso(parseSheetDate("28 ส.ค. 26"))).toBe("2026-08-28");
    expect(parseSheetDate("")).toBeNull();
    expect(parseSheetDate("ไม่ใช่วันที่")).toBeNull();
  });
});

describe("normalize", () => {
  it("merges spelling variants", () => {
    for (const s of ["G-TEC", "G-Tec", "G-TEKT"]) expect(normalizeCustomer(s)).toBe("G-TEKT");
    for (const s of ["INABA", "Inaba", "Thai Inaba", "Thai inaba"]) expect(normalizeCustomer(s)).toBe("Thai Inaba");
    expect(normalizeCustomer("Eurofin")).toBe("Eurofins");
    expect(normalizeCustomer("TRF")).toBe("TRF Feed Mill");
    expect(normalizeCustomer(" Nutrix ")).toBe("Nutrix");
    expect(normalizeCompany("Moto Foods")).toBe("MOTO");
    expect(normalizeCompany("MOTO")).toBe("MOTO");
    expect(normalizeCompany("Wynn Seger")).toBe("WYNN");
    expect(normalizeCompany("ALL")).toBeNull();
  });
});

describe("parseLedger", () => {
  it("totals match the sheet per company", () => {
    expect(sum(parseLedger(read("wynn"), "WYNN"))).toBe(33_277_240);
    expect(sum(parseLedger(read("smor"), "SMOR"))).toBe(14_362_111);
    expect(sum(parseLedger(read("scc"), "SCC"))).toBe(1_704_560);
    expect(sum(parseLedger(read("moto"), "MOTO"))).toBe(5_571_376.35);
  });
  it("keeps duplicate PO numbers and trims them", () => {
    const rows = parseLedger(read("wynn"), "WYNN");
    expect(rows.filter((r) => r.poNumber === "4101582015")).toHaveLength(2);
    expect(rows.find((r) => r.poNumber === "INK3-IG20261119-00206")).toBeTruthy();
    expect(rows.some((r) => r.poNumber === "")).toBe(false);
    expect(rows.find((r) => r.poNumber === "PODE-126110145")?.isNew).toBe(true);
  });
  it("keeps rows without a date", () => {
    const r = parseLedger(read("scc"), "SCC").find((x) => x.poNumber === "INK-FC20260126-00300");
    expect(r).toBeTruthy();
    expect(r?.poDate).toBeNull();
  });
});

describe("parseMeeting", () => {
  const m = parseMeeting(read("meeting"));
  it("reads orders with owner and due date", () => {
    expect(m.orders).toHaveLength(29);
    const o = m.orders.find((x) => x.poNumber === "INK-PJ20260122-00001");
    expect(o).toMatchObject({ company: "SMOR", owner: "PT", urgent: true });
    expect(iso(o!.dueDate)).toBe("2026-11-26");
  });
  it("reads quotations", () => {
    expect(m.quotations[0]).toMatchObject({ quoteNumber: "202608001", value: 5_400_000, probability: 40, owner: "CS", company: "WYNN" });
    expect(sum(m.quotations)).toBe(14_337_720);
  });
  it("reads progress rows and issues", () => {
    expect(m.progress).toHaveLength(6);
    expect(m.progress.find((p) => p.title === "Pallet Modify")?.progress).toBe(10);
    expect(m.issues.length).toBe(9);
    expect(m.issues.find((i) => i.topic.startsWith("เช่า Pallet"))).toMatchObject({ company: "SMOR", owner: "PT" });
    expect(m.issues.find((i) => i.topic === "ยอดขายไม่ได้ตามเป้า")?.company).toBeNull();
  });
});
