import { getViewer } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { maybeGenerateNotifications } from "@/lib/notifications";
import { BottomNav } from "@/components/shell/bottom-nav";
import { Sidebar } from "@/components/shell/sidebar";
import { SIDEBAR_COOKIE } from "@/components/shell/sidebar-cookie";
import { SidebarProvider } from "@/components/shell/sidebar-state";
import { cookies } from "next/headers";
import { ThemeSync } from "@/components/shell/theme-sync";
import { Topbar } from "@/components/shell/topbar";
import { UnsavedGuard } from "@/components/shell/unsaved-guard";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const viewer = await getViewer({ allowDefaultPassword: true });
  await maybeGenerateNotifications();
  const [unread, latest] = await Promise.all([
    prisma.notification.count({ where: { userId: viewer.id, read: false } }),
    prisma.notification.findMany({
      where: { userId: viewer.id },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);
  const collapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === "1";
  const user = {
    name: viewer.name,
    initials: viewer.initials,
    role: viewer.role,
  };
  return (
    <SidebarProvider defaultCollapsed={collapsed}>
      <div className="flex min-h-dvh">
        <ThemeSync theme={viewer.theme} />
        <UnsavedGuard />
        <Sidebar user={user} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar
            isMgmt={viewer.role === "MANAGEMENT"}
            unread={unread}
            items={latest.map((n) => ({
              ...n,
              createdAt: n.createdAt.toISOString(),
            }))}
          />
          <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 pt-6 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:px-6 lg:pb-6">
            {children}
          </main>
          <BottomNav user={user} />
        </div>
      </div>
    </SidebarProvider>
  );
}
