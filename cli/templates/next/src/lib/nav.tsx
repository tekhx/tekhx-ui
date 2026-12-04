"use client";
/* Routing for the screens, on Next.js. The screens in src/screens use only these four
 * names, so the same screens run on Next.js and on Vite (where this file uses React Router). */
import NextLink from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, type AnchorHTMLAttributes } from "react";

export function usePath(): string {
  return usePathname() ?? "/";
}

/** The query string. Next.js needs a <Suspense> around any component that reads it. */
export function useParams(): URLSearchParams {
  const p = useSearchParams();
  return useMemo(() => new URLSearchParams(p?.toString() ?? ""), [p]);
}

export function useGo() {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  return useMemo(() => {
    const to = (href: string) => (href.startsWith("?") ? `${pathname}${href === "?" ? "" : href}` : href);
    return {
      /** A new history entry: Back returns here. */
      push: (href: string) => router.push(to(href), { scroll: !href.startsWith("?") }),
      /** Same entry: filters and sort, which should not fill the history. */
      replace: (href: string) => router.replace(to(href), { scroll: false }),
      back: () => router.back(),
    };
  }, [router, pathname]);
}

export function Link({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <NextLink href={href} {...rest} />;
}

/** The tab title. On Next.js each page's `metadata` sets it, so this does nothing. */
export function usePageTitle(_title: string) {}
