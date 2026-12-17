import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Pager({ page, pages, total, base, params }: { page: number; pages: number; total: number; base: string; params: Record<string, string> }) {
  if (pages <= 1) return <p className="mt-3 text-xs text-muted-foreground">{total} รายการ</p>;
  const href = (p: number) => `${base}?${new URLSearchParams({ ...params, page: String(p) })}`;
  return (
    <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
      <span>
        {total} รายการ · หน้า {page}/{pages}
      </span>
      <div className="flex gap-1">
        <Button asChild={page > 1} variant="outline" size="sm" disabled={page <= 1} aria-label="หน้าก่อน">
          {page > 1 ? (
            <Link href={href(page - 1)}>
              <ChevronLeft className="size-4" />
            </Link>
          ) : (
            <ChevronLeft className="size-4" />
          )}
        </Button>
        <Button asChild={page < pages} variant="outline" size="sm" disabled={page >= pages} aria-label="หน้าถัดไป">
          {page < pages ? (
            <Link href={href(page + 1)}>
              <ChevronRight className="size-4" />
            </Link>
          ) : (
            <ChevronRight className="size-4" />
          )}
        </Button>
      </div>
    </div>
  );
}
