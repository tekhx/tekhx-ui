import type { ReactNode } from "react";

/* The company named on letterheads. Lives in lib (not in components/documents) because
   configureKit({ company }) holds one, and lib must install without any component. */

/** The issuing company — printed as the letterhead on every document. A
 *  letterhead always shows address, phone, email and tax ID. */
export type CompanyInfo = {
  name: string;
  /** Registered name when it differs from the trading name (the name on the company registration). */
  legalName?: string;
  /** A short line under the name: what the company does ("Hospitality supplies since 1998"). */
  tagline?: string;
  /** A logo image URL (PNG/SVG/data URI). Used when `mark` is not given. */
  logoUrl?: string;
  /** A logo drawn as React (an inline SVG). Wins over `logoUrl`. */
  mark?: ReactNode;
  /** One line per address line: street, city/region/postcode, country. */
  addressLines: string[];
  phone: string;
  email: string;
  website?: string;
  /** Printed beside `kitConfig.taxIdLabel` ("Tax ID", "VAT No.", "EIN"…). */
  taxId: string;
  /** The documents' accent colour. Default: the app's `--tx-accent`. */
  accent?: string;
  /** Where customers pay — printed on invoices, statements and quotations. */
  bank?: BankDetails;
};

export type BankDetails = {
  bankName: string;
  accountName: string;
  accountNumber: string;
  /** Routing / sort code / BSB. */
  routingNumber?: string;
  swift?: string;
  /** What the payer should quote ("Quote the invoice number"). */
  reference?: string;
};
