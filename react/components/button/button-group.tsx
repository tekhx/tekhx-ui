import type { HTMLAttributes, Ref } from "react";
import { cn } from "../../lib/cn";

export type ButtonGroupProps = HTMLAttributes<HTMLDivElement> & {
  ref?: Ref<HTMLDivElement>;
  /** Join the buttons into one bar with shared borders. Default false (spaced). */
  attached?: boolean;
  orientation?: "horizontal" | "vertical";
};

/** Groups related buttons; `attached` joins them into one segmented bar. */
export function ButtonGroup({ attached = false, orientation = "horizontal", className, ref, ...rest }: ButtonGroupProps) {
  return <div ref={ref} role="group" data-orientation={orientation} data-attached={attached ? "" : undefined} className={cn("tx-button-group", className)} {...rest} />;
}
