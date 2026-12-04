import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@/tekhx-ui/tekhx-ui.css";
import "@/styles/app.css";
import { brandColorCss } from "@/tekhx-ui";
import { ACCENT, APP_NAME, APP_TAGLINE } from "@/brand";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: APP_TAGLINE,
};

/* Runs before the first paint: the stored theme, else the OS setting — no flash of the wrong one.
   The key matches <ThemeProvider storageKey> in providers.tsx. */
const themeScript = `try {
  var t = localStorage.getItem("app-theme");
  if (t !== "light" && t !== "dark") t = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.dataset.theme = t;
} catch (e) {}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* Your brand colour, every accent shade for light and dark, painted with the first byte. */}
        <style dangerouslySetInnerHTML={{ __html: brandColorCss({ accent: ACCENT }) }} />
      </head>
      <body className="tx-app">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
