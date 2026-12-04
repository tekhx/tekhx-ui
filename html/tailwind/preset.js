// Tekhx UI — the kit's tokens as a Tailwind v3 preset. GENERATED from the kit's tokens.css by
// packages/html/scripts/build.tsx; do not edit. (Line comments: a glob's "**/" would end a block comment.)
//
//   tailwind.config.js:
//     import tekhx from "./public/tekhx-ui/html/tailwind/preset.js";
//     export default { presets: [tekhx], content: ["./templates/**/*.html"] };
//
//   Tailwind v3 writes plain (unlayered) CSS, which beats the kit's layers — its reset would undo the kit.
//   Build its reset and its utilities as two files and load each into a layer around the kit's:
//     tailwindcss -i base.in.css -o public/build/tw-base.css     (base.in.css: @tailwind base;)
//     tailwindcss -i app.in.css  -o public/build/tw.css          (app.in.css:  @tailwind components; @tailwind utilities;)
//     <head>:
//       <style>@layer base, tx, utilities;
//         @import url("/build/tw-base.css") layer(base);
//         @import url("/build/tw.css") layer(utilities);</style>
//       <link rel="stylesheet" href="/tekhx-ui/tekhx-ui.css">
//
//   Utilities: bg-tx-surface, text-tx-fg-muted, rounded-tx-md, shadow-tx-2, font-tx-sans, text-tx-sm…;
//   `dark:` follows <html data-theme="dark">. Colours are live variables: opacity modifiers (bg-tx-accent/50)
//   need Tailwind v4 (theme.css).
export default {
  "darkMode": [
    "selector",
    "[data-theme=\"dark\"]"
  ],
  "theme": {
    "extend": {
      "colors": {
        "tx-bg": "var(--tx-bg)",
        "tx-surface": "var(--tx-surface)",
        "tx-chart-1": "var(--tx-chart-1)",
        "tx-chart-5": "var(--tx-chart-5)",
        "tx-surface-2": "var(--tx-surface-2)",
        "tx-surface-3": "var(--tx-surface-3)",
        "tx-overlay": "var(--tx-overlay)",
        "tx-control": "var(--tx-control)",
        "tx-control-hover": "var(--tx-control-hover)",
        "tx-fg": "var(--tx-fg)",
        "tx-fg-muted": "var(--tx-fg-muted)",
        "tx-fg-subtle": "var(--tx-fg-subtle)",
        "tx-fg-disabled": "var(--tx-fg-disabled)",
        "tx-border": "var(--tx-border)",
        "tx-border-strong": "var(--tx-border-strong)",
        "tx-control-border": "var(--tx-control-border)",
        "tx-control-border-hover": "var(--tx-control-border-hover)",
        "tx-hairline": "var(--tx-hairline)",
        "tx-scrim": "var(--tx-scrim)",
        "tx-accent": "var(--tx-accent)",
        "tx-accent-hover": "var(--tx-accent-hover)",
        "tx-accent-fg": "var(--tx-accent-fg)",
        "tx-accent-text": "var(--tx-accent-text)",
        "tx-accent-subtle": "var(--tx-accent-subtle)",
        "tx-accent-border": "var(--tx-accent-border)",
        "tx-ring": "var(--tx-ring)",
        "tx-info": "var(--tx-info)",
        "tx-success": "var(--tx-success)",
        "tx-warning": "var(--tx-warning)",
        "tx-danger": "var(--tx-danger)",
        "tx-neutral": "var(--tx-neutral)",
        "tx-on-tone": "var(--tx-on-tone)",
        "tx-count-bg": "var(--tx-count-bg)",
        "tx-info-fg": "var(--tx-info-fg)",
        "tx-warning-fg": "var(--tx-warning-fg)",
        "tx-neutral-solid": "var(--tx-neutral-solid)",
        "tx-neutral-solid-hover": "var(--tx-neutral-solid-hover)",
        "tx-neutral-solid-fg": "var(--tx-neutral-solid-fg)",
        "tx-highlight": "var(--tx-highlight)",
        "tx-paper": "var(--tx-paper)",
        "tx-ring-halo": "var(--tx-ring-halo)"
      },
      "borderRadius": {
        "tx-sm": "var(--tx-r-sm)",
        "tx-md": "var(--tx-r-md)",
        "tx-lg": "var(--tx-r-lg)",
        "tx-full": "var(--tx-r-full)"
      },
      "boxShadow": {
        "tx-1": "var(--tx-elev-1)",
        "tx-2": "var(--tx-elev-2)",
        "tx-3": "var(--tx-elev-3)",
        "tx-float": "var(--tx-elev-float)",
        "tx-window": "var(--tx-elev-window)"
      },
      "fontSize": {
        "tx-xs": "var(--tx-fs-xs)",
        "tx-sm": "var(--tx-fs-sm)",
        "tx-md": "var(--tx-fs-md)",
        "tx-lg": "var(--tx-fs-lg)",
        "tx-xl": "var(--tx-fs-xl)",
        "tx-2xl": "var(--tx-fs-2xl)",
        "tx-3xl": "var(--tx-fs-3xl)",
        "tx-4xl": "var(--tx-fs-4xl)"
      },
      "fontWeight": {
        "tx-regular": "var(--tx-fw-regular)",
        "tx-medium": "var(--tx-fw-medium)",
        "tx-semibold": "var(--tx-fw-semibold)",
        "tx-bold": "var(--tx-fw-bold)"
      },
      "letterSpacing": {
        "tx-display": "var(--tx-tracking-display)",
        "tx-title": "var(--tx-tracking-title)",
        "tx-body": "var(--tx-tracking-body)",
        "tx-label": "var(--tx-tracking-label)",
        "tx-caps": "var(--tx-tracking-caps)"
      },
      "fontFamily": {
        "tx-sans": "var(--tx-font-sans)",
        "tx-mono": "var(--tx-font-mono)"
      },
      "spacing": {
        "tx-1": "var(--tx-space-1)",
        "tx-2": "var(--tx-space-2)",
        "tx-3": "var(--tx-space-3)",
        "tx-4": "var(--tx-space-4)",
        "tx-5": "var(--tx-space-5)",
        "tx-6": "var(--tx-space-6)",
        "tx-8": "var(--tx-space-8)"
      },
      "height": {
        "tx-sm": "var(--tx-h-sm)",
        "tx-md": "var(--tx-h-md)",
        "tx-lg": "var(--tx-h-lg)"
      }
    }
  }
};
