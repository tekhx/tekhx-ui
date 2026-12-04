/* Routing for the screens, on React Router. The screens in src/screens use only these four
 * names, so the same screens run on Vite and on Next.js (where this file uses next/navigation). */
import { useEffect, useMemo, type AnchorHTMLAttributes } from "react";
import { Link as RouterLink, useLocation, useNavigate, useSearchParams } from "react-router";
import { APP_NAME } from "@/brand";

export function usePath(): string {
  return useLocation().pathname;
}

export function useParams(): URLSearchParams {
  const [p] = useSearchParams();
  return useMemo(() => new URLSearchParams(p), [p]);
}

export function useGo() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return useMemo(() => {
    const to = (href: string) => (href.startsWith("?") ? `${pathname}${href === "?" ? "" : href}` : href);
    return {
      /** A new history entry: Back returns here. */
      push: (href: string) => { navigate(to(href), { preventScrollReset: href.startsWith("?") }); if (!href.startsWith("?")) window.scrollTo({ top: 0 }); },
      /** Same entry: filters and sort, which should not fill the history. */
      replace: (href: string) => navigate(to(href), { replace: true, preventScrollReset: true }),
      back: () => navigate(-1),
    };
  }, [navigate, pathname]);
}

export function Link({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <RouterLink to={href} {...rest} />;
}

/** The tab title: "Invoices · Acme". */
export function usePageTitle(title: string) {
  useEffect(() => { document.title = title ? `${title} · ${APP_NAME}` : APP_NAME; }, [title]);
}
