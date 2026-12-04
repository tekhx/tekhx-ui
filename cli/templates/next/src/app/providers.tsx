"use client";
import type { ReactNode } from "react";
import { ThemeProvider, Toaster } from "@/tekhx-ui";
import "@/brand"; // configureKit() runs in the browser too, so money and dates format the same on both sides

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider storageKey="app-theme" defaultTheme="system">
      {children}
      <Toaster position="bottom-right" />
    </ThemeProvider>
  );
}
