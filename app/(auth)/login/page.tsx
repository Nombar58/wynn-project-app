import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getViewerOrNull } from "@/lib/auth/session";
import { BrandLogo } from "@/components/shell/brand-logo";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { LoginArt } from "./login-art";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "เข้าสู่ระบบ" };

export default async function LoginPage() {
  if (await getViewerOrNull()) redirect("/");
  return (
    <main className="relative grid min-h-dvh bg-background lg:grid-cols-2">
      {/* faint grid backdrop, like the reference */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] [background-size:56px_56px] opacity-40 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
      />
      <div className="absolute top-4 right-4 z-10 lg:right-auto lg:left-4">
        <ThemeToggle />
      </div>

      <section className="relative flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center gap-4 text-center">
            <BrandLogo className="h-14" priority />
            <div>
              <h1 className="text-xl font-semibold tracking-tight">เข้าสู่ระบบ Sales Tracker</h1>
              <p className="mt-1 text-sm text-muted-foreground">ยินดีต้อนรับกลับ</p>
            </div>
          </div>
          <LoginForm />
          <p className="mt-8 text-center text-xs text-muted-foreground">
            ยังไม่มีบัญชี? ติดต่อผู้ดูแลระบบ (Management) เพื่อสร้างบัญชีให้
          </p>
        </div>
      </section>

      <section className="relative hidden p-4 lg:block">
        <div className="relative h-full overflow-hidden rounded-2xl border bg-zinc-950">
          <LoginArt />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-8 pt-24 text-white">
            <p className="text-lg font-semibold">ยอดขาย งาน และ Cash Flow ของทั้งกลุ่ม ในที่เดียว</p>
            <p className="mt-1 text-sm text-white/70">Wynn Seger · Smor · SCC · Moto Food</p>
          </div>
        </div>
      </section>
    </main>
  );
}
