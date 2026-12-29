import type { Metadata } from "next";
import Link from "next/link";
import { ProductGroupActions, ProductGroupDialog } from "@/components/settings/product-groups";
import { requireManagement } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { formatThb, num } from "@/lib/domain/money";

export const metadata: Metadata = { title: "กลุ่มสินค้า" };

export default async function ProductGroupsPage() {
  await requireManagement();
  const [groups, sums] = await Promise.all([
    prisma.productGroup.findMany({ orderBy: [{ isOther: "asc" }, { name: "asc" }], include: { _count: { select: { jobs: true } } } }),
    prisma.job.groupBy({ by: ["productGroupId"], where: { status: { not: "CANCELLED" } }, _sum: { value: true } }),
  ]);
  const total = new Map(sums.map((s) => [s.productGroupId, num(s._sum.value)]));
  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">ใช้จัดอันดับสินค้าขายดีในแดชบอร์ด ลบได้เฉพาะกลุ่มที่ไม่มีงาน</p>
        <ProductGroupDialog />
      </div>
      <ul className="divide-y rounded-2xl border bg-card">
        {groups.map((g) => (
          <li key={g.id} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <Link href={`/jobs?group=${g.id}`} className="block truncate text-sm font-medium hover:underline">
                {g.name}
              </Link>
              <div className="text-xs text-muted-foreground tabular-nums">
                {g._count.jobs} งาน · {formatThb(total.get(g.id) ?? 0)}
              </div>
            </div>
            {g.isOther ? <span className="text-xs text-muted-foreground">กลุ่มของระบบ</span> : <ProductGroupActions id={g.id} name={g.name} canDelete={g._count.jobs === 0} />}
          </li>
        ))}
      </ul>
    </>
  );
}
