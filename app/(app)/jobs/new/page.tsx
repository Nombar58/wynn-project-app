import type { Metadata } from "next";
import { JobForm } from "@/components/jobs/job-form";
import { PageHeader } from "@/components/shell/ui";
import { getViewer } from "@/lib/auth/session";
import { todayInput } from "@/lib/format";
import { isManagement } from "@/lib/scope-core";
import { jobFormOptions } from "../form-options";

export const metadata: Metadata = { title: "งานใหม่" };

export default async function NewJobPage() {
  const viewer = await getViewer();
  const opts = await jobFormOptions();
  const today = todayInput();
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="งานใหม่" description="บันทึก Order / PO ที่ได้รับ" />
      <JobForm
        {...opts}
        canAssign={isManagement(viewer)}
        values={{ companyId: "", customerName: "", ownerId: "none", poNumber: "", title: "", type: "", productGroupId: "", poDate: today, value: "", vatExempt: false, cost: "", status: "NEW", progress: "0", startDate: today, dueDate: "", statusNote: "", urgent: false }}
      />
    </div>
  );
}
