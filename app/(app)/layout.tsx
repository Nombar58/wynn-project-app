import { getViewer } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { maybeGenerateNotifications } from "@/lib/notifications";
import { Sidebar } from "@/components/shell/sidebar";
import { ThemeSync } from "@/components/shell/theme-sync";
import { Topbar } from "@/components/shell/topbar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  await maybeGenerateNotifications();
  const [unread, latest] = await Promise.all([
    prisma.notification.count({ where: { userId: viewer.id, read: false } }),
    prisma.notification.findMany({ where: { userId: viewer.id }, orderBy: { createdAt: "desc" }, take: 8 }),
  ]);
  const user = { name: viewer.name, initials: viewer.initials, role: viewer.role };
  return (
    <div className="flex min-h-dvh">
      <ThemeSync theme={viewer.theme} />
      <Sidebar user={user} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          user={user}
          unread={unread}
          items={latest.map((n) => ({ ...n, createdAt: n.createdAt.toISOString() }))}
        />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 lg:px-6">{children}</main>
      </div>
    </div>
  );
}
