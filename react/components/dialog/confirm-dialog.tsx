"use client";

import { useState, type ReactNode } from "react";
import { Button, type Tone } from "../button/button";
import { Dialog } from "./dialog";

export type ConfirmDialogProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The element that opens it. Omit when you control `open` yourself. */
  trigger?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** Extra content between the description and the buttons (a reason field, a summary). */
  children?: ReactNode;
  confirmLabel?: ReactNode;
  cancelLabel?: ReactNode;
  /** "danger" for destructive actions. Default "accent". */
  tone?: Tone;
  /** Runs on confirm. If it returns a promise the button spins until it settles, and the dialog closes only on success. */
  onConfirm: () => void | Promise<unknown>;
  onCancel?: () => void;
};

/**
 * "Are you sure?" in one line:
 *
 *   <ConfirmDialog trigger={<Button tone="danger">Delete</Button>} tone="danger"
 *     title="Delete invoice INV-0142?" description="This cannot be undone."
 *     confirmLabel="Delete" onConfirm={() => api.delete(id)} />
 */
export function ConfirmDialog({ open, defaultOpen, onOpenChange, trigger, title, description, children, confirmLabel = "Confirm", cancelLabel = "Cancel", tone = "accent", onConfirm, onCancel }: ConfirmDialogProps) {
  const [own, setOwn] = useState(defaultOpen ?? false);
  const isOpen = open ?? own;
  const setOpen = (v: boolean) => { if (open === undefined) setOwn(v); onOpenChange?.(v); };
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    try {
      const r = onConfirm();
      if (r && typeof (r as Promise<unknown>).then === "function") {
        setBusy(true);
        await r;
      }
      setOpen(false);
    } catch {
      /* The caller shows the error (a toast); the dialog stays open to retry. */
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={(v) => { if (!busy) { if (!v) onCancel?.(); setOpen(v); } }}>
      {trigger ? <Dialog.Trigger asChild>{trigger}</Dialog.Trigger> : null}
      <Dialog.Content size="sm" role="alertdialog" showClose={false} closeOnOutsidePress={false}>
        <Dialog.Header>
          <Dialog.Title>{title}</Dialog.Title>
          {description ? <Dialog.Description>{description}</Dialog.Description> : null}
        </Dialog.Header>
        {children ? <Dialog.Body>{children}</Dialog.Body> : null}
        <Dialog.Footer>
          <Dialog.Close asChild><Button variant="outline" disabled={busy}>{cancelLabel}</Button></Dialog.Close>
          <Button tone={tone} loading={busy} onClick={confirm} data-autofocus>{confirmLabel}</Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog.Root>
  );
}
