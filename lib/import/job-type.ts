import type { JobType } from "@prisma/client";

const SERVICE_RE =
  /ซ่อม|งานเช่า|repair|overhaul|modify|renew encoder|rental|line marking|inspection|transportation|deliver|labour|replace of|improvement|additional (lab|works)|walkway roof|bicycle parking|outlet phase|access point system|pallet stacker/i;

/**
 * Product/service split for the jobs in the original Google Sheet (seed data only).
 * The lists in the job_type migration were generated from this and reviewed by hand;
 * new jobs get their type from the form.
 */
export function sheetJobType(title: string): JobType | null {
  if (/^vibration$/i.test(title.trim())) return null; // title doesn't say what was sold
  return SERVICE_RE.test(title) ? "SERVICE" : "PRODUCT";
}

/** Product groups created by the product_groups migration (ids are fixed there). First match wins. */
export const SHEET_GROUPS: { id: string; name: string; match: RegExp }[] = [
  { id: "pg_beef_tallow", name: "Beef Tallow", match: /tallow/i },
  { id: "pg_bread_crumbs", name: "Bread Crumbs", match: /bread crumbs/i },
  { id: "pg_gusset_bag", name: "Gusset Bag", match: /gusset/i },
  { id: "pg_chicken_oil", name: "Chicken Oil", match: /chicken oil/i },
  { id: "pg_pallet", name: "พาเลท", match: /pallet/i },
  { id: "pg_basket", name: "ตะกร้าพลาสติก", match: /plastic basket/i },
  { id: "pg_box", name: "กล่อง/ลังพลาสติก", match: /plastic box|box plastic|tp-box|plastic crate/i },
  { id: "pg_sensor", name: "เซนเซอร์", match: /proximity|sensor|loadcell/i },
  { id: "pg_locker", name: "ล็อกเกอร์", match: /locker/i },
  { id: "pg_lab", name: "วัสดุ/เฟอร์นิเจอร์ห้องแล็บ", match: /renovation cost/i },
  { id: "pg_other", name: "อื่นๆ", match: /./ },
];

export function sheetProductGroupId(title: string): string | null {
  return sheetJobType(title) === "PRODUCT" ? SHEET_GROUPS.find((g) => g.match.test(title))!.id : null;
}
