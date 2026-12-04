"use client";
/* The error pages, full screen: 404 (no such page) and 500 (something broke while loading). */
import type { ReactNode } from "react";
import { Button, ErrorPage, ArrowLeftIcon, RefreshIcon } from "@/tekhx-ui";
import { APP_NAME, COMPANY, Logo } from "@/brand";
import { Link, useGo, usePageTitle } from "@/lib/nav";

function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="app-error">
      <header className="app-error-top"><Link href="/" className="app-brand"><Logo size={26} /><span className="app-brand-name">{APP_NAME}</span></Link></header>
      <main className="app-error-main">{children}</main>
      <footer className="app-error-foot"><span>© {new Date().getFullYear()} {COMPANY.name}</span><a href={`mailto:${COMPANY.email}`}>Contact support</a></footer>
    </div>
  );
}

export function NotFoundScreen() {
  usePageTitle("Page not found");
  const go = useGo();
  return (
    <Frame>
      <ErrorPage
        code={404} title="We can't find that page"
        message="The link may be old, or it was copied only in part. The dashboard and the invoice list are a click away."
        actions={<><Button onClick={() => go.push("/")}>Go to the dashboard</Button><Button variant="outline" startIcon={<ArrowLeftIcon />} onClick={() => go.back()}>Go back</Button></>}
      />
    </Frame>
  );
}

/** `reset` tries the page again (Next.js passes one; on Vite it reloads). */
export function ServerErrorScreen({ reset, reference }: { reset?: () => void; reference?: string }) {
  usePageTitle("Something went wrong");
  const go = useGo();
  return (
    <Frame>
      <ErrorPage
        code={500} title="Something went wrong on our side"
        message="This page didn't load. Nothing you saved was lost. Try again in a moment; if it keeps happening, send us the reference below."
        reference={reference}
        actions={<><Button startIcon={<RefreshIcon />} onClick={() => (reset ? reset() : window.location.reload())}>Try again</Button><Button variant="outline" onClick={() => go.push("/")}>Go to the dashboard</Button></>}
      />
    </Frame>
  );
}
