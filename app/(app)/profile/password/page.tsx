import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PasswordForm } from "@/components/settings/settings-forms";
import { PageHeader, Panel } from "@/components/shell/ui";
import { getViewer } from "@/lib/auth/session";

export const metadata: Metadata = { title: "เปลี่ยนรหัสผ่าน" };

export default async function PasswordPage() {
  const { mustChangePassword: first } = await getViewer({ allowDefaultPassword: true });
  return (
    <div className="mx-auto max-w-md">
      {!first && (
        <Link href="/profile" className="mb-3 inline-flex min-h-9 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> โปรไฟล์
        </Link>
      )}
      <PageHeader title="เปลี่ยนรหัสผ่าน" description="เปลี่ยนแล้ว เครื่องอื่นที่ล็อกอินค้างไว้จะออกจากระบบทันที" />
      {first && (
        <div role="status" className="mb-4 rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm">
          กรุณาเปลี่ยนรหัสผ่านเริ่มต้นก่อนใช้งาน
        </div>
      )}
      <Panel>
        <PasswordForm next={first ? "/" : "/profile"} />
      </Panel>
    </div>
  );
}
