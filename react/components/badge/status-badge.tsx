import type { ReactNode, Ref } from "react";
import { Badge, type BadgeProps, type BadgeTone } from "./badge";

/** The built-in status → tone map. Keys are lower case with single spaces. */
export const STATUS_TONES: Readonly<Record<string, BadgeTone>> = {
  // Not started, parked or finished without a verdict
  draft: "neutral", new: "neutral", inactive: "neutral", archived: "neutral", closed: "neutral", "not started": "neutral", unassigned: "neutral",
  // Waiting on someone
  pending: "warning", "for review": "warning", "in review": "warning", "under review": "warning", "for approval": "warning", "awaiting approval": "warning",
  "on hold": "warning", due: "warning", "due soon": "warning", unpaid: "warning", "partially paid": "warning", partial: "warning", returned: "warning", "needs info": "warning", "low stock": "warning",
  // Moving
  sent: "info", open: "info", "in progress": "info", processing: "info", submitted: "info", scheduled: "info", issued: "info", ordered: "info", shipped: "info", "in transit": "info", assigned: "info",
  // Done well
  approved: "success", paid: "success", posted: "success", active: "success", completed: "success", complete: "success", done: "success", delivered: "success",
  received: "success", verified: "success", settled: "success", published: "success", accepted: "success", resolved: "success", "in stock": "success",
  // Went wrong or stopped
  rejected: "danger", overdue: "danger", void: "danger", voided: "danger", cancelled: "danger", canceled: "danger", failed: "danger", declined: "danger",
  expired: "danger", blocked: "danger", suspended: "danger", disputed: "danger", "out of stock": "danger", lost: "danger",
};

const normalize = (s: string) => s.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");

/** The tone for a status word: your `tones` first, then the built-in map, else "neutral". */
export function statusTone(status: string, tones?: Record<string, BadgeTone>): BadgeTone {
  const key = normalize(status);
  if (tones) for (const [k, t] of Object.entries(tones)) if (normalize(k) === key) return t;
  return STATUS_TONES[key] ?? "neutral";
}

/** "IN_PROGRESS" → "In progress". */
export function statusLabel(status: string): string {
  const s = normalize(status);
  return s ? s[0]!.toUpperCase() + s.slice(1) : s;
}

export type StatusBadgeProps = Omit<BadgeProps, "tone" | "children"> & {
  ref?: Ref<HTMLSpanElement>;
  /** The status as stored: "paid", "FOR_REVIEW", "In progress". */
  status: string;
  /** Force a tone instead of looking the status up. */
  tone?: BadgeTone;
  /** Extra or overriding status → tone pairs, e.g. `{ "for pickup": "info" }`. */
  tones?: Record<string, BadgeTone>;
  /** What the chip says. Default: the status in sentence case. */
  label?: ReactNode;
};

/**
 * A business status chip: `<StatusBadge status="overdue" />` picks the tone from the word,
 * shows a dot and writes the label in sentence case.
 */
export function StatusBadge({ status, tone, tones, label, dot = true, ...rest }: StatusBadgeProps) {
  const t = tone ?? statusTone(status, tones);
  return (
    <Badge tone={t} dot={dot} data-status={normalize(status)} {...rest}>
      {label ?? statusLabel(status)}
    </Badge>
  );
}
