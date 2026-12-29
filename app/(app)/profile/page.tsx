import type { Metadata } from "next";
import { PasswordForm } from "@/components/settings/settings-forms";
import { PageHeader, Panel } from "@/components/shell/ui";
import { getViewer } from "@/lib/auth/session";

export const metadata: Metadata = { title: "โปรไฟล์" };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ first?: string }> }) {
  const viewer = await getViewer({ allowDefaultPassword: true });
  const first = (await searchParams).first === "1" || viewer.mustChangePassword;
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="โปรไฟล์" description={`${viewer.name} · ${viewer.role === "MANAGEMENT" ? "Management" : "Sale Engineer"}`} />
      {first && (
        <div role="status" className="mb-4 rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm">
          กรุณาเปลี่ยนรหัสผ่านเริ่มต้นก่อนใช้งาน
        </div>
      )}
      <Panel title="เปลี่ยนรหัสผ่าน">
        <PasswordForm />
      </Panel>
      <p className="mt-4 text-xs text-muted-foreground">ธีมสว่าง/มืด เปลี่ยนได้จากปุ่มมุมขวาบน ระบบจะจำค่าไว้ในบัญชีของคุณ</p>
    </div>
  );
}
