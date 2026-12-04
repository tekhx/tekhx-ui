# Acme — a Tekhx UI starter

A working business app to build on: sign-in, a dashboard, an invoice list with record forms and a
printable invoice, settings, error pages, light and dark. Built with [Tekhx UI](https://ui.tekhx.com).

```sh
npm install
npm run dev
```

Sign in with the filled-in sample account (any password of 8+ characters; `wrong-password` shows a refused
sign-in).

## Make it yours

1. **`src/brand.tsx`** — the app name, the logo (an inline SVG), the accent colour (one hex; every shade in
   light and dark is derived from it), the company printed on letterheads, and the signed-in user.
   Also swap the favicon (`public/favicon.svg` on Vite, `src/app/icon.svg` on Next.js).
2. **`src/data/store.ts`** — the one place screens read and write records. It serves the sample data in
   memory; replace `load()` and `api.*` with calls to your API. The shapes are in `src/data/types.ts`.
   Delete `src/data/sample.ts` when you no longer need it.
3. **`src/screens/SignIn.tsx`** — connect `signIn()` to your auth.

## Map

```
src/
  brand.tsx              name, logo, colour, letterhead, user
  data/                  types, the store (plug your API here), sample data
  screens/               the pages — shared by both starters
    AppFrame.tsx         sidebar (NAV), queue shortcuts, top bar, search, notifications, account
    Dashboard.tsx        figures, chart, needs attention, recent activity
    Invoices.tsx         the list: filters and sort in the address, row actions, export
    InvoiceDialog.tsx    one invoice in a modal (?invoice=INV-1042, ?new=1): form, items, Save bar
    InvoicePrint.tsx     the printed invoice: preview, Print, Save as PDF
    Settings.tsx         company, defaults, theme, notifications
    SignIn.tsx           sign-in page
    ErrorScreen.tsx      404 and 500
  lib/nav.tsx            the router glue (Next.js or React Router)
  lib/url.ts             table state and records in the address
  styles/app.css         your styles (`app-…` classes); the kit's are `tx-…`
  tekhx-ui/              the kit's components — yours to edit; `npx tekhx-ui add <name>` brings more
```

## Add a page

Create the screen in `src/screens`, give it a route (Next.js: `src/app/(app)/<path>/page.tsx`; Vite:
`src/routes.tsx`) and a link in `NAV` at the top of `src/screens/AppFrame.tsx`.

## More components

```sh
npx tekhx-ui list            # everything in the kit, ✓ = installed
npx tekhx-ui add kanban-board event-calendar
```

Docs and examples for every component: https://ui.tekhx.com
