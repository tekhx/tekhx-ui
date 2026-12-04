/* ─────────────────────────────────────────────────────────────────────────────
 * YOUR BRAND — the one file to change when this starter becomes your product.
 *
 *   APP_NAME   the name in the sidebar, the tab title and the sign-in page
 *   Logo       the mark beside the name (an inline SVG: swap the shapes for yours)
 *   ACCENT     one hex; the kit derives every accent shade, in light and dark, from it
 *   COMPANY    the letterhead printed on invoices and PDF reports (with the logo)
 *   USER       who is signed in, until you connect your auth
 *
 * Imported by the root layout (server) and by the client screens, so money and dates
 * format the same on both sides.
 * ───────────────────────────────────────────────────────────────────────────── */
import { configureKit, type CompanyInfo } from "@/tekhx-ui";

export const APP_NAME = "Acme";
export const APP_TAGLINE = "Billing and receivables";

/** The brand colour. Buttons, links, the selected row and focus rings follow it. */
export const ACCENT = "#3a56b0";

/** Sample company — every value is a placeholder. Letterheads always show address, phone, email and tax ID. */
export const COMPANY: CompanyInfo = {
  name: "Acme Supply Co.",
  legalName: "Acme Supply Company LLC",
  tagline: "Sample company — replace in src/brand.tsx",
  addressLines: ["100 Example Avenue, Suite 200", "Springfield, ST 00000", "United States"],
  phone: "+1 (555) 010-0100",
  email: "billing@acme.example",
  website: "acme.example",
  taxId: "00-0000000",
  mark: <Logo size={40} />,
  bank: {
    bankName: "Example National Bank",
    accountName: "Acme Supply Co.",
    accountNumber: "000123456789",
    routingNumber: "000000000",
    reference: "Quote the invoice number",
  },
};

/** The signed-in person, until your auth provides one. */
export const USER = { name: "Jordan Avery", email: "jordan@acme.example", role: "Finance lead" };

configureKit({
  locale: "en-US",
  currency: "USD",
  taxIdLabel: "Tax ID",
  taxLabel: "Sales tax",
  company: COMPANY,
});

/**
 * The placeholder mark: three stacked layers — a ledger of records, one on top of the other.
 * It is drawn in the accent colour, so it follows ACCENT; replace the paths with your own logo.
 */
export function Logo({ size = 28, className, inverse = false, decorative = false }: { size?: number; className?: string; inverse?: boolean; decorative?: boolean }) {
  // On an accent-coloured panel (`inverse`) the layers are drawn in the panel's text colour.
  const ink = inverse ? "var(--tx-accent-fg, #fff)" : "var(--tx-accent)";
  const dot = inverse ? "var(--tx-accent)" : "var(--tx-accent-fg, #fff)";
  return (
    <svg
      className={className} width={size} height={size} viewBox="0 0 32 32"
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": `${APP_NAME} logo` })}
    >
      <path d="M16 19.6 4.6 13.9a1 1 0 0 1 0-1.8L15.1 6.9a2 2 0 0 1 1.8 0l10.5 5.2a1 1 0 0 1 0 1.8z" fill={ink} />
      <path d="m6.9 16.3 8.2 4.1a2 2 0 0 0 1.8 0l8.2-4.1 2.3 1.2a1 1 0 0 1 0 1.8L16.9 24.5a2 2 0 0 1-1.8 0L4.6 19.3a1 1 0 0 1 0-1.8z" fill={ink} opacity=".62" />
      <path d="m6.9 21.7 8.2 4.1a2 2 0 0 0 1.8 0l8.2-4.1 2.3 1.2a1 1 0 0 1 0 1.8L16.9 29.9a2 2 0 0 1-1.8 0L4.6 24.7a1 1 0 0 1 0-1.8z" fill={ink} opacity=".32" />
      <circle cx="16" cy="13" r="2.2" fill={dot} />
    </svg>
  );
}
