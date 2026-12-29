"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { markRead } from "@/app/(app)/shell-actions";

/** Opens what the notification is about and marks it as read. */
export function NotificationLink({ id, read, href, ...props }: { id: string; read: boolean; href: string } & Omit<React.ComponentProps<typeof Link>, "href">) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Link
      {...props}
      href={href}
      aria-busy={pending || undefined}
      onClick={(e) => {
        if (read) return;
        if (e.ctrlKey || e.metaKey || e.shiftKey) return void markRead(id);
        // mark first: navigating at once would drop the action's reply and leave the old count on the bell
        e.preventDefault();
        start(async () => {
          await markRead(id).catch(() => {});
          router.push(href);
        });
      }}
    />
  );
}
