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
