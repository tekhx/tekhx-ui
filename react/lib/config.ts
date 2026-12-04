import type { CompanyInfo } from "./company";

/** Kit-wide settings for how numbers, money and dates read. Call once at startup:
 *
 *   configureKit({ locale: "en-GB", currency: "GBP" });
 */
/** A print design for the kit's documents — see `DOCUMENT_TEMPLATES`. */
export type DocumentTemplate = "classic" | "modern" | "minimal" | "executive" | "bold";

export type KitConfig = {
  /** BCP 47 locale for numbers and dates. Default "en-US". */
  locale: string;
  /** ISO 4217 code used when an amount names none. Default "USD". */
  currency: string;
  /** Label for the company tax number on documents (TIN, VAT No., EIN, ABN…). Default "Tax ID". */
  taxIdLabel: string;
  /** Label of the sales-tax line (VAT, GST, Sales tax…). Default "Tax". */
  taxLabel: string;
  /** The house print design every document uses unless it names its own `template`. Default "classic". */
  documentTemplate: DocumentTemplate;
  /** The documents' accent colour when neither the document nor `company.accent` gives one. Default: the app's `--tx-accent`. */
  documentAccent?: string;
  /** The company on letterheads when a document or report names none — a DataTable's PDF report uses it. */
  company?: CompanyInfo;
};

const config: KitConfig = { locale: "en-US", currency: "USD", taxIdLabel: "Tax ID", taxLabel: "Tax", documentTemplate: "classic" };

export function configureKit(next: Partial<KitConfig>): void {
  Object.assign(config, next);
}

export const kitConfig: Readonly<KitConfig> = config;
