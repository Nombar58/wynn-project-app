import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-sm text-muted-foreground">404</p>
      <h1 className="text-xl font-semibold">ไม่พบหน้านี้ หรือคุณไม่มีสิทธิ์เข้าถึง</h1>
      <Button asChild variant="outline">
        <Link href="/">กลับหน้าแดชบอร์ด</Link>
      </Button>
    </main>
  );
}
