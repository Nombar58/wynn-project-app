import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JobForm } from "@/components/jobs/job-form";
import { PageHeader } from "@/components/shell/ui";
import { getViewer } from "@/lib/auth/session";
import { getJobForViewer } from "@/lib/jobs/service";
import { toInputDate } from "@/lib/format";
import { isManagement } from "@/lib/scope-core";
import { jobFormOptions } from "../../form-options";

export const metadata: Metadata = { title: "แก้ไขงาน" };

export default async function EditJobPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await getViewer();
  const job = await getJobForViewer(viewer, (await params).id);
  if (!job) notFound();
  const opts = await jobFormOptions();
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="แก้ไขงาน" description={job.title} />
      <JobForm
        {...opts}
        canAssign={isManagement(viewer)}
        values={{
          id: job.id,
          companyId: job.companyId,
          customerName: job.customer.name,
          ownerId: job.ownerId ?? "none",
          poNumber: job.poNumber,
          title: job.title,
          type: job.type ?? "",
          productGroupId: job.productGroupId ?? "",
          poDate: toInputDate(job.poDate),
          value: String(job.value),
          vatExempt: job.vatExempt,
          cost: job.cost == null ? "" : String(job.cost),
          status: job.status,
          progress: String(job.progress),
          startDate: toInputDate(job.startDate),
          dueDate: toInputDate(job.dueDate),
          statusNote: job.statusNote,
          urgent: job.urgent,
        }}
      />
    </div>
  );
}
