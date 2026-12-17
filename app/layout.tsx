import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/providers";
// Self-hosted (no runtime download): IBM Plex Sans Thai is a loopless (ไม่มีหัว) Thai face.
import "@fontsource/ibm-plex-sans-thai/400.css";
import "@fontsource/ibm-plex-sans-thai/500.css";
import "@fontsource/ibm-plex-sans-thai/600.css";
import "@fontsource/ibm-plex-sans-thai/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export const metadata: Metadata = {
  title: { default: "Wynn Seger Sales Tracker", template: "%s · Wynn Seger Sales Tracker" },
  description: "ติดตามยอดขาย งาน และกระแสเงินสด",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th" suppressHydrationWarning>
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
