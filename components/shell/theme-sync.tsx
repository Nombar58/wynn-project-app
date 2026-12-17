"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";

/** Applies the user's saved theme once per browser session (so a new device picks it up). */
export function ThemeSync({ theme }: { theme: string }) {
  const { setTheme } = useTheme();
  useEffect(() => {
    try {
      if (sessionStorage.getItem("theme-synced")) return;
      sessionStorage.setItem("theme-synced", "1");
    } catch {
      /* storage unavailable */
    }
    setTheme(theme);
  }, [theme, setTheme]);
  return null;
}
