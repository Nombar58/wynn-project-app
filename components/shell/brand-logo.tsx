import Image from "next/image";
import { cn } from "@/lib/utils";
import logo from "@/public/wynn-logo.png";

/** Wynn Seger Corporation wordmark. Brightened in dark mode so the grey type keeps its contrast. */
export function BrandLogo({ className, priority }: { className?: string; priority?: boolean }) {
  return <Image src={logo} alt="Wynn Seger Corporation" unoptimized priority={priority} className={cn("h-8 w-auto max-w-full object-contain select-none dark:brightness-[1.6]", className)} />;
}
