import type { Metadata } from "next";
import { Suspense } from "react";
import { Invoices } from "@/screens/Invoices";

export const metadata: Metadata = { title: "Invoices" };

/* The list reads its filters from the address, so it renders inside <Suspense>. */
export default function Page() {
  return <Suspense><Invoices /></Suspense>;
}
