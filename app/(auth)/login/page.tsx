import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BarChart3 } from "lucide-react";
import { getViewerOrNull } from "@/lib/auth/session";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "เข้าสู่ระบบ" };

export default async function LoginPage() {
  if (await getViewerOrNull()) redirect("/");
  return (
    <main className="relative flex min-h-dvh items-center justify-center p-4">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <BarChart3 className="size-5" aria-hidden />
          </div>
          <div>
            <h1 className="text-xl font-semibold">Wynn Sales Tracker</h1>
            <p className="text-sm text-muted-foreground">ระบบติดตามยอดขายและงานโครงการ</p>
          </div>
        </div>
        <div className="rounded-2xl border bg-card p-6 shadow-sm">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
