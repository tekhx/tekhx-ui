import type { ReactNode } from "react";
import { AppFrame } from "@/screens/AppFrame";

/* Every signed-in page sits in the app frame: sidebar, top bar, footer.
   Guard it here once you have auth (redirect to /sign-in when there is no session). */
export default function AppLayout({ children }: { children: ReactNode }) {
  return <AppFrame>{children}</AppFrame>;
}
