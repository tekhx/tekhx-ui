/** Join class names, skipping falsy parts: `cn("tx-button", loading && "is-loading", className)`. */
export function cn(...parts: Array<string | false | null | undefined>): string {
  let out = "";
  for (const p of parts) if (p) out = out ? `${out} ${p}` : p;
  return out;
}
