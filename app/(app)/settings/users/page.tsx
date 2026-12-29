import type { Metadata } from "next";
import { UserDialog, UserRowActions } from "@/components/settings/settings-forms";
import { StatusPill } from "@/components/shell/ui";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireManagement } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "ผู้ใช้ & สิทธิ์" };

export default async function UsersPage() {
  await requireManagement();
  const users = await prisma.user.findMany({ orderBy: [{ role: "asc" }, { initials: "asc" }], include: { _count: { select: { jobs: true } } } });
  return (
    <>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Management เห็นทุกงาน · Sale Engineer เห็นเฉพาะงานที่รับผิดชอบ</p>
        <UserDialog />
      </div>
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">ชื่อ</TableHead>
              <TableHead>อีเมล</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="text-right">งาน</TableHead>
              <TableHead>สถานะ</TableHead>
              <TableHead className="pr-4" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="pl-4">
                  <div className="flex items-center gap-2">
                    <span className="flex size-7 items-center justify-center rounded-full bg-primary/12 text-xs font-semibold text-primary">{u.initials}</span>
                    {u.name}
                  </div>
                </TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell>{u.role === "MANAGEMENT" ? <StatusPill tone="info">Management</StatusPill> : <StatusPill tone="neutral">Sale Engineer</StatusPill>}</TableCell>
                <TableCell className="text-right tabular-nums">{u._count.jobs}</TableCell>
                <TableCell>
                  {!u.active ? <StatusPill tone="neutral">ปิดใช้งาน</StatusPill> : u.mustChangePassword ? <StatusPill tone="warn">ยังไม่เปลี่ยนรหัสผ่าน</StatusPill> : <StatusPill tone="good">ใช้งาน</StatusPill>}
                </TableCell>
                <TableCell className="pr-4">
                  <UserRowActions values={{ id: u.id, name: u.name, initials: u.initials, email: u.email, role: u.role, active: u.active }} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
