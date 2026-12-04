import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import "@/tekhx-ui/tekhx-ui.css";
import "@/styles/app.css";
import { brandColorCss, ThemeProvider, Toaster } from "@/tekhx-ui";
import { ACCENT, APP_NAME } from "@/brand";
import { router } from "./routes";

// Your brand colour, every accent shade for light and dark, before the first render.
const brand = document.createElement("style");
brand.textContent = brandColorCss({ accent: ACCENT });
document.head.append(brand);
document.title = APP_NAME;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider storageKey="app-theme" defaultTheme="system">
      <RouterProvider router={router} />
      <Toaster position="bottom-right" />
    </ThemeProvider>
  </StrictMode>,
);
