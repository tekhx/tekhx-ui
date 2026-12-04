import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // "@/tekhx-ui", "@/screens/…": the @ alias points at src (tsconfig.json says the same).
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: {
    rolldownOptions: {
      output: {
        /* Long-lived chunks the browser keeps across deploys: React, then the kit parts every page needs,
           then the kit parts only some pages use (grouped by those pages). Your screens stay small. */
        codeSplitting: {
          groups: [
            { name: "react", test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/, priority: 30 },
            { name: "kit", test: /src[\\/]tekhx-ui[\\/]/, tags: ["$initial"], priority: 20 },
            { name: "kit-more", test: /src[\\/]tekhx-ui[\\/]/, priority: 10, entriesAware: true, entriesAwareMergeThreshold: 40_000 },
          ],
        },
      },
    },
  },
});
