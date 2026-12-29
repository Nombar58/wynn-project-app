"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { saveJobAction } from "@/app/(app)/jobs/actions";
import { Field, NativeSelect } from "@/components/shell/form-fields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { JOB_TYPE } from "@/lib/format";
import type { ActionState } from "@/lib/validation/common";

export type JobFormValues = {
  id?: string;
  companyId: string;
  customerName: string;
  ownerId: string;
  poNumber: string;
  title: string;
  type: string;
  productGroupId: string;
  poDate: string;
  value: string;
  vatExempt: boolean;
  cost: string;
  status: string;
  progress: string;
  startDate: string;
  dueDate: string;
  statusNote: string;
  urgent: boolean;
};

const STATUSES = [
  ["NEW", "ใหม่"],
  ["IN_PROGRESS", "กำลังดำเนินการ"],
  ["DELIVERED", "ส่งมอบแล้ว"],
  ["BILLED", "วางบิลแล้ว"],
  ["PAID", "รับเงินแล้ว"],
  ["CANCELLED", "ยกเลิก"],
];

export function JobForm({
  values,
  companies,
  customers,
  engineers,
  productGroups,
  canAssign,
}: {
  values: JobFormValues;
  companies: { id: string; name: string }[];
  customers: string[];
  engineers: { id: string; initials: string; name: string }[];
  productGroups: { id: string; name: string }[];
  canAssign: boolean;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveJobAction, {});
  const [type, setType] = useState(values.type);
  const e = state.fieldErrors ?? {};
  const err = (n: string) => ({ "aria-invalid": !!e[n] || undefined, "aria-describedby": e[n] ? `${n}-error` : undefined });

  return (
    <form action={action} className="space-y-6">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <section className="rounded-2xl border bg-card p-5">
        <h2 className="mb-4 text-sm font-semibold">ข้อมูลงาน</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="ชื่องาน / รายการ" name="title" error={e.title} className="sm:col-span-2">
            <Input id="title" name="title" defaultValue={values.title} required {...err("title")} />
          </Field>
          <Field label="บริษัท" name="companyId" error={e.companyId}>
            <NativeSelect id="companyId" name="companyId" defaultValue={values.companyId} required {...err("companyId")}>
              <option value="">เลือกบริษัท</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="ประเภทงาน" name="type" error={e.type}>
            <NativeSelect id="type" name="type" value={type} onChange={(ev) => setType(ev.target.value)} required {...err("type")}>
              <option value="">เลือกประเภท</option>
              {Object.entries(JOB_TYPE).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {type === "PRODUCT" && (
            <Field label="กลุ่มสินค้า" name="productGroupId" error={e.productGroupId}>
              <NativeSelect id="productGroupId" name="productGroupId" defaultValue={values.productGroupId} required {...err("productGroupId")}>
                <option value="">เลือกกลุ่มสินค้า</option>
                {productGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          )}
          <Field label="ลูกค้า" name="customerName" error={e.customerName}>
            <Input id="customerName" name="customerName" list="customer-list" defaultValue={values.customerName} required {...err("customerName")} />
            <datalist id="customer-list">
              {customers.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <Field label="เลขที่ PO / เอกสาร" name="poNumber" error={e.poNumber}>
            <Input id="poNumber" name="poNumber" defaultValue={values.poNumber} />
          </Field>
          <Field label="วันที่รับ PO" name="poDate" error={e.poDate}>
            <Input id="poDate" name="poDate" type="date" defaultValue={values.poDate} />
          </Field>
          {canAssign && (
            <Field label="ผู้รับผิดชอบ" name="ownerId">
              <NativeSelect id="ownerId" name="ownerId" defaultValue={values.ownerId}>
                <option value="none">ยังไม่ระบุ</option>
                {engineers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.initials} · {u.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          )}
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-5">
        <h2 className="mb-4 text-sm font-semibold">Sales & Margin</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="มูลค่า (บาท ก่อน VAT)" name="value" error={e.value} hint="ระบบคิด VAT 7% ให้ ยกเว้นงานที่เลือก “ไม่คิด VAT”">
            <Input id="value" name="value" type="number" step="0.01" min="0" inputMode="decimal" defaultValue={values.value} required {...err("value")} />
          </Field>
          <Field label="ต้นทุน (บาท)" name="cost" error={e.cost} hint="ใช้คำนวณ Margin — เว้นว่างได้ถ้ายังไม่ทราบ">
            <Input id="cost" name="cost" type="number" step="0.01" min="0" inputMode="decimal" defaultValue={values.cost} {...err("cost")} />
          </Field>
          <label className="flex items-center gap-2 self-start text-sm sm:pt-8">
            <Checkbox name="vatExempt" defaultChecked={values.vatExempt} /> ไม่คิด VAT
          </label>
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-5">
        <h2 className="mb-4 text-sm font-semibold">สถานะ & Timeline</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="สถานะ" name="status">
            <NativeSelect id="status" name="status" defaultValue={values.status}>
              {STATUSES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="ความคืบหน้า (%)" name="progress" error={e.progress}>
            <Input id="progress" name="progress" type="number" min="0" max="100" step="1" defaultValue={values.progress} {...err("progress")} />
          </Field>
          <Field label="วันเริ่มงาน" name="startDate" error={e.startDate}>
            <Input id="startDate" name="startDate" type="date" defaultValue={values.startDate} />
          </Field>
          <Field label="กำหนดส่งมอบ" name="dueDate" error={e.dueDate}>
            <Input id="dueDate" name="dueDate" type="date" defaultValue={values.dueDate} {...err("dueDate")} />
          </Field>
          <Field label="สถานะหน้างาน / หมายเหตุ" name="statusNote" className="sm:col-span-2 lg:col-span-3">
            <Textarea id="statusNote" name="statusNote" defaultValue={values.statusNote} rows={2} maxLength={1000} />
          </Field>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox name="urgent" defaultChecked={values.urgent} /> งานด่วน (Urgent)
            </label>
          </div>
        </div>
      </section>

      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button asChild variant="outline">
          <Link href={values.id ? `/jobs/${values.id}` : "/jobs"}>ยกเลิก</Link>
        </Button>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          บันทึก
        </Button>
      </div>
    </form>
  );
}
