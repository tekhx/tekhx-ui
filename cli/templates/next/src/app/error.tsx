"use client";
import { useEffect } from "react";
import { ServerErrorScreen } from "@/screens/ErrorScreen";

/* Any page that throws while rendering lands here. Report the error to your logging service. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return <ServerErrorScreen reset={reset} reference={error.digest} />;
}
