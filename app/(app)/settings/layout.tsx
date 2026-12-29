import { SettingsTabs } from "@/components/settings/settings-forms";
import { PageHeader } from "@/components/shell/ui";
import { requireManagement } from "@/lib/auth/session";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  await requireManagement();
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="ตั้งค่า" description="ผู้ใช้ สิทธิ์ เป้าหมายยอดขาย และกลุ่มสินค้า (เฉพาะ Management)" />
      <SettingsTabs />
      {children}
    </div>
  );
}
