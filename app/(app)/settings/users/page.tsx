import type { Metadata } from "next";
import { UserDialog, UserRowActions } from "@/components/settings/settings-forms";
import { CardList, DataTable, ListCard } from "@/components/shell/list";
import { StatusPill } from "@/components/shell/ui";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireManagement } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "ผู้ใช้ & สิทธิ์" };

export default async function UsersPage() {
  await requireManagement();
  const users = await prisma.user.findMany({ orderBy: [{ role: "asc" }, { initials: "asc" }], include: { _count: { select: { jobs: true } } } });
  const state = (u: (typeof users)[number]) =>
    !u.active ? <StatusPill tone="neutral">ปิดใช้งาน</StatusPill> : u.mustChangePassword ? <StatusPill tone="warn">ยังไม่เปลี่ยนรหัสผ่าน</StatusPill> : <StatusPill tone="good">ใช้งาน</StatusPill>;
  const role = (u: (typeof users)[number]) => (u.role === "MANAGEMENT" ? <StatusPill tone="info">Management</StatusPill> : <StatusPill tone="neutral">Sale Engineer</StatusPill>);
  const actions = (u: (typeof users)[number]) => <UserRowActions values={{ id: u.id, name: u.name, initials: u.initials, email: u.email, role: u.role, active: u.active }} />;
  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Management เห็นทุกงาน · Sale Engineer เห็นเฉพาะงานที่รับผิดชอบ</p>
        <UserDialog />
      </div>
      <CardList>
        {users.map((u) => (
          <ListCard key={u.id} title={`${u.initials} · ${u.name}`} sub={u.email} pills={<>{role(u)}{state(u)}</>} meta={<span>{u._count.jobs} งาน</span>} actions={actions(u)} />
        ))}
      </CardList>
      <DataTable>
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
                <TableCell>{role(u)}</TableCell>
                <TableCell className="text-right tabular-nums">{u._count.jobs}</TableCell>
                <TableCell>
                  {state(u)}
                </TableCell>
                <TableCell className="pr-4">
                  {actions(u)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataTable>
    </>
  );
}
