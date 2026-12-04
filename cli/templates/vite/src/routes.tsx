/* The app's pages. Add one: a route here, a link in NAV (src/screens/AppFrame.tsx). */
import type { ComponentType } from "react";
import { createBrowserRouter, Outlet, useRouteError } from "react-router";
import { AppFrame, PageLoading } from "@/screens/AppFrame";
import { NotFoundScreen, ServerErrorScreen } from "@/screens/ErrorScreen";

/* Each page downloads when it is first opened, so the first load stays small. */
const page = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) => async () => ({ Component: (await load())[name] });

/** Any page that throws while rendering lands here. Report the error to your logging service. */
function Crashed() {
  const error = useRouteError();
  console.error(error);
  return <ServerErrorScreen />;
}

/* Every signed-in page sits in the app frame. Guard it here once you have auth
   (a `loader` that redirects to /sign-in when there is no session). */
function Frame() {
  return <AppFrame><Outlet /></AppFrame>;
}

export const router = createBrowserRouter([
  { path: "/sign-in", lazy: page(() => import("@/screens/SignIn"), "SignIn"), errorElement: <Crashed />, hydrateFallbackElement: <div className="app-blank" /> },
  {
    element: <Frame />,
    errorElement: <Crashed />,
    // While the first page's code downloads: the frame, with the page in outline.
    hydrateFallbackElement: <AppFrame><PageLoading /></AppFrame>,
    children: [
      { index: true, lazy: page(() => import("@/screens/Dashboard"), "Dashboard") },
      { path: "invoices", lazy: page(() => import("@/screens/Invoices"), "Invoices") },
      { path: "settings", lazy: page(() => import("@/screens/Settings"), "Settings") },
    ],
  },
  { path: "*", element: <NotFoundScreen /> },
]);
