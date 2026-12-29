/* One-time import of the Google Sheet (data/seed/*.csv) into MySQL. Re-running wipes and reloads. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { JobStatus, PrismaClient, Role } from "@prisma/client";
import { hashPassword } from "../lib/auth/password";
import { sheetJobType, sheetProductGroupId } from "../lib/import/job-type";
import { CompanyCode, LedgerRow, parseLedger, parseMeeting } from "../lib/import/parse-sheet";

const prisma = new PrismaClient();
const read = (n: string) => readFileSync(path.join(__dirname, "..", "data", "seed", `${n}.csv`), "utf8");

const COMPANIES: { code: CompanyCode; name: string; legalName: string; target: number; file: string }[] = [
  { code: "WYNN", name: "Wynn Seger", legalName: "บริษัท วินน์ ซีเกอร์ คอร์ปอเรชั่น จำกัด", target: 30_000_000, file: "wynn" },
  { code: "SMOR", name: "Smor", legalName: "บริษัท สมอร์ จำกัด", target: 25_000_000, file: "smor" },
  { code: "SCC", name: "SCC", legalName: "บริษัท เอสซีซี เอ็นเตอร์ไพรส์ จำกัด", target: 10_000_000, file: "scc" },
  { code: "MOTO", name: "Moto Food", legalName: "บริษัท โมโต ฟู้ดส์ จำกัด", target: 35_000_000, file: "moto" },
];
const ENGINEERS = ["PT", "CS", "JN", "CP", "RP", "PP", "NS"];
export const DEFAULT_PASSWORD = "changeme123";

const IN_PROGRESS_RE = /รอส่ง|อยู่ระหว่าง|กำลัง|แบ่งส่ง|ส่งภายใน|รอแก้ไข|มัดจำ|รอวันจัดส่ง|รอผลิต/;

export function statusFromNote(note: string): JobStatus {
  if (IN_PROGRESS_RE.test(note)) return "IN_PROGRESS";
  if (/วางบิล/.test(note)) return "BILLED";
  return "IN_PROGRESS";
}

async function main() {
  // wipe (dev re-seed)
  await prisma.notification.deleteMany();
  await prisma.billingInstallment.deleteMany();
  await prisma.milestone.deleteMany();
  await prisma.quotation.deleteMany();
  await prisma.issue.deleteMany();
  await prisma.job.deleteMany();
  await prisma.target.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.company.deleteMany();
  await prisma.user.deleteMany();
  await prisma.appState.deleteMany();

  const pw = await hashPassword(DEFAULT_PASSWORD);
  const users = new Map<string, string>();
  const admin = await prisma.user.create({
    data: { name: "ผู้จัดการฝ่ายขาย", initials: "MGR", email: "admin@wynn.local", passwordHash: pw, role: Role.MANAGEMENT },
  });
  users.set("MGR", admin.id);
  for (const ini of ENGINEERS) {
    const u = await prisma.user.create({
      data: { name: `Sale Eng. ${ini}`, initials: ini, email: `${ini.toLowerCase()}@wynn.local`, passwordHash: pw },
    });
    users.set(ini, u.id);
  }
  const userId = (ini: string | null) => (ini ? users.get(ini) ?? null : null);

  const companies = new Map<CompanyCode, string>();
  for (const c of COMPANIES) {
    const row = await prisma.company.create({ data: { code: c.code, name: c.name, legalName: c.legalName } });
    companies.set(c.code, row.id);
    await prisma.target.create({ data: { companyId: row.id, year: 2026, amount: c.target } });
  }

  const customers = new Map<string, string>();
  const customerId = async (name: string) => {
    const n = name || "ไม่ระบุ";
    let id = customers.get(n);
    if (!id) {
      id = (await prisma.customer.upsert({ where: { name: n }, create: { name: n }, update: {} })).id;
      customers.set(n, id);
    }
    return id;
  };

  const meeting = parseMeeting(read("meeting"));
  const orderByPo = new Map(meeting.orders.map((o) => [o.poNumber.trim(), o]));
  const ledger: LedgerRow[] = COMPANIES.flatMap((c) => parseLedger(read(c.file), c.code));

  const totals = new Map<CompanyCode, number>();
  const created: { id: string; company: CompanyCode; customer: string; value: number }[] = [];
  for (const r of ledger) {
    const o = orderByPo.get(r.poNumber);
    const status: JobStatus = o ? statusFromNote(o.statusNote) : "PAID";
    const job = await prisma.job.create({
      data: {
        companyId: companies.get(r.company)!,
        customerId: await customerId(r.customer),
        ownerId: userId(o?.owner ?? null),
        poNumber: r.poNumber,
        title: o?.title || r.description,
        type: sheetJobType(o?.title || r.description),
        productGroupId: sheetProductGroupId(o?.title || r.description),
        // ledger tabs mix M/D and D/M; the meeting tab spells the month out, so trust it when present
        poDate: o?.poDate ?? r.poDate,
        startDate: o?.poDate ?? r.poDate,
        value: r.value,
        vat: r.vat,
        status,
        progress: status === "PAID" || status === "BILLED" ? 100 : 0,
        dueDate: o?.dueDate ?? null,
        completedDate: status === "PAID" ? r.poDate : null,
        statusNote: o?.statusNote ?? "",
        urgent: o?.urgent ?? false,
      },
    });
    created.push({ id: job.id, company: r.company, customer: r.customer, value: r.value });
    totals.set(r.company, (totals.get(r.company) ?? 0) + r.value);
  }

  // §4 progress → match by company + customer + value
  const unmatched: string[] = [];
  for (const p of meeting.progress) {
    const hit = created.find(
      (j) => j.company === p.company && j.customer === p.customer && Math.abs(j.value - p.value) < 1,
    );
    if (!hit) {
      unmatched.push(`${p.company} ${p.title} ${p.value}`);
      continue;
    }
    await prisma.job.update({
      where: { id: hit.id },
      data: {
        progress: Math.round(p.progress),
        statusNote: p.statusNote,
        ownerId: userId(p.owner) ?? undefined,
        status: p.progress >= 100 ? undefined : "IN_PROGRESS",
      },
    });
  }

  for (const q of meeting.quotations) {
    if (!q.company) continue;
    await prisma.quotation.create({
      data: {
        companyId: companies.get(q.company)!,
        customerId: await customerId(q.customer),
        ownerId: userId(q.owner),
        quoteNumber: q.quoteNumber,
        title: q.title,
        value: q.value,
        expectedClose: q.expectedClose,
        probability: Math.round(q.probability),
        note: q.note.slice(0, 1000),
      },
    });
  }

  for (const i of meeting.issues) {
    await prisma.issue.create({
      data: {
        companyId: i.company ? companies.get(i.company)! : null,
        customerId: i.customer ? await customerId(i.customer) : null,
        ownerId: userId(i.owner),
        topic: i.topic || i.problem || i.solution,
        problem: i.problem.slice(0, 1000),
        solution: i.solution.slice(0, 1000),
        dueDate: i.dueDate,
        statusText: i.statusText.slice(0, 1000),
      },
    });
  }

  for (const [code, t] of totals) console.log(`${code} jobs total: ${t.toLocaleString("en-US", { minimumFractionDigits: 2 })}`);
  console.log(`jobs ${ledger.length}, quotations ${meeting.quotations.length}, issues ${meeting.issues.length}`);
  if (unmatched.length) console.log(`progress rows with no matching PO (skipped): ${unmatched.join("; ")}`);
  console.log(`logins: admin@wynn.local and <initials>@wynn.local, password "${DEFAULT_PASSWORD}"`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
