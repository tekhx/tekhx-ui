"use client";

import { createContext, useContext, useId, useRef, type HTMLAttributes, type ReactNode, type Ref, type RefObject, type ButtonHTMLAttributes, type CSSProperties } from "react";
import { cn } from "../../lib/cn";
import { Tooltip } from "../tooltip/tooltip";
import { useComposedRefs } from "../../lib/compose-refs";
import { useControllableState } from "../../lib/useControllableState";
import { Portal } from "../../lib/portal";
import { Slot } from "../../lib/slot";
import { useFocusTrap } from "../../lib/focus";
import { useDismiss } from "../../lib/dismiss";
import { useScrollLock } from "../../lib/scroll-lock";
import { usePresence } from "../../lib/presence";

type Ctx = {
  open: boolean;
  setOpen: (v: boolean) => void;
  titleId: string;
  descriptionId: string;
  triggerRef: RefObject<HTMLElement | null>;
};
const DialogContext = createContext<Ctx | null>(null);

function useDialog(part: string): Ctx {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error(`<Dialog.${part}> must be inside <Dialog.Root>.`);
  return ctx;
}

export type DialogRootProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
};

function Root({ open, defaultOpen = false, onOpenChange, children }: DialogRootProps) {
  const [isOpen, setOpen] = useControllableState({ value: open, defaultValue: defaultOpen, onChange: onOpenChange });
  const id = useId();
  const triggerRef = useRef<HTMLElement | null>(null);
  return (
    <DialogContext.Provider value={{ open: isOpen, setOpen, titleId: `${id}-title`, descriptionId: `${id}-desc`, triggerRef }}>
      {children}
    </DialogContext.Provider>
  );
}

type ButtonPartProps = ButtonHTMLAttributes<HTMLButtonElement> & { ref?: Ref<HTMLButtonElement>; asChild?: boolean };

function Trigger({ asChild, onClick, ref, ...rest }: ButtonPartProps) {
  const ctx = useDialog("Trigger");
  const setRef = useComposedRefs(ref, ctx.triggerRef as Ref<HTMLButtonElement>);
  const props = {
    ...rest,
    "aria-haspopup": "dialog" as const,
    "aria-expanded": ctx.open,
    "data-state": ctx.open ? "open" : "closed",
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => { onClick?.(e); if (!e.defaultPrevented) ctx.setOpen(true); },
  };
  if (asChild) return <Slot ref={setRef as Ref<HTMLElement>} {...(props as HTMLAttributes<HTMLElement>)} />;
  return <button ref={setRef} type="button" {...props} />;
}

export type DialogContentProps = HTMLAttributes<HTMLDivElement> & {
  ref?: Ref<HTMLDivElement>;
  /** Width: sm 400, md 520 (default), lg 720, xl 960, 2xl 1240 at full height (a record over a page), full = the viewport less a margin. On phones 2xl and full are edge-to-edge sheets. */
  size?: "sm" | "md" | "lg" | "xl" | "2xl" | "full";
  /** What scrolls when the content is long. "body" (default): only Dialog.Body — the header and footer stay
   *  put. "content": the whole dialog scrolls as one, header and footer included. */
  scroll?: "body" | "content";
  /** Close on a press outside. Default true. Turn off for forms that would lose input. */
  closeOnOutsidePress?: boolean;
  /** Close on Escape. Default true. */
  closeOnEscape?: boolean;
  /** Show the × button in the corner. Default true. */
  showClose?: boolean;
  /** Element to focus on open. Default: the first `[data-autofocus]`, else the first focusable. */
  initialFocus?: RefObject<HTMLElement | null>;
  /** Portal target. Default document.body. */
  container?: Element | null;
};

/* How deep this dialog sits inside other dialogs. A dialog opened from inside another (a payment form
   over an invoice) stacks one layer above it — even when both open in the same render, where the inner
   one would otherwise reach the page first and end up underneath. */
const DepthContext = createContext(0);

function Content({ scroll = "body", size = "md", closeOnOutsidePress = true, closeOnEscape = true, showClose = true, initialFocus, container, className, children, ref, ...rest }: DialogContentProps) {
  const ctx = useDialog("Content");
  const depth = useContext(DepthContext);
  const layer = depth ? ({ "--_depth": depth } as CSSProperties) : undefined;
  const presence = usePresence(ctx.open);
  const panel = useRef<HTMLDivElement>(null);
  const setPanel = useComposedRefs(ref, panel, presence.ref);

  useFocusTrap(panel, ctx.open && presence.mounted, { initialFocus });
  useScrollLock(ctx.open);
  useDismiss({ enabled: ctx.open, inside: [panel], escape: closeOnEscape, outside: closeOnOutsidePress, onDismiss: () => ctx.setOpen(false) });

  if (!presence.mounted) return null;
  return (
    <Portal container={container}>
      <div className="tx-dialog-overlay" data-state={presence.state} aria-hidden="true" style={layer} />
      <div className="tx-dialog-positioner" style={layer}>
        <div
          ref={setPanel}
          role="dialog"
          aria-modal="true"
          aria-labelledby={ctx.titleId}
          aria-describedby={ctx.descriptionId}
          tabIndex={-1}
          data-state={presence.state}
          data-size={size}
          data-scroll={scroll}
          className={cn("tx-dialog", className)}
          {...rest}
        >
          <DepthContext.Provider value={depth + 1}>{children}</DepthContext.Provider>
          {showClose ? (
            <Tooltip content={closeOnEscape ? <>Close <kbd className="tx-tooltip-kbd">Esc</kbd></> : "Close"} side="bottom">
              <button type="button" className="tx-dialog-x" aria-label="Close" onClick={() => ctx.setOpen(false)}>
                <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </Tooltip>
          ) : null}
        </div>
      </div>
    </Portal>
  );
}

type DivProps = HTMLAttributes<HTMLDivElement> & { ref?: Ref<HTMLDivElement> };

function Header({ className, ref, ...rest }: DivProps) {
  return <div ref={ref} className={cn("tx-dialog-header", className)} {...rest} />;
}

function Title({ className, ref, ...rest }: HTMLAttributes<HTMLHeadingElement> & { ref?: Ref<HTMLHeadingElement> }) {
  const ctx = useDialog("Title");
  return <h2 ref={ref} id={ctx.titleId} className={cn("tx-dialog-title", className)} {...rest} />;
}

function Description({ className, ref, ...rest }: HTMLAttributes<HTMLParagraphElement> & { ref?: Ref<HTMLParagraphElement> }) {
  const ctx = useDialog("Description");
  return <p ref={ref} id={ctx.descriptionId} className={cn("tx-dialog-description", className)} {...rest} />;
}

function Body({ className, ref, ...rest }: DivProps) {
  return <div ref={ref} className={cn("tx-dialog-body", className)} {...rest} />;
}

function Footer({ className, ref, ...rest }: DivProps) {
  return <div ref={ref} className={cn("tx-dialog-footer", className)} {...rest} />;
}

/** Closes the dialog. `asChild` puts that behaviour on your own button: `<Dialog.Close asChild><Button>Cancel</Button></Dialog.Close>`. */
function Close({ asChild, onClick, ref, ...rest }: ButtonPartProps) {
  const ctx = useDialog("Close");
  const props = { ...rest, onClick: (e: React.MouseEvent<HTMLButtonElement>) => { onClick?.(e); if (!e.defaultPrevented) ctx.setOpen(false); } };
  if (asChild) return <Slot ref={ref as Ref<HTMLElement>} {...(props as HTMLAttributes<HTMLElement>)} />;
  return <button ref={ref} type="button" {...props} />;
}

/**
 * A modal window. Focus moves in and stays in, Escape or a press outside closes it,
 * and focus returns to the trigger.
 *
 *   <Dialog.Root>
 *     <Dialog.Trigger asChild><Button>Edit customer</Button></Dialog.Trigger>
 *     <Dialog.Content>
 *       <Dialog.Header><Dialog.Title>Edit customer</Dialog.Title></Dialog.Header>
 *       <Dialog.Body>…</Dialog.Body>
 *       <Dialog.Footer>
 *         <Dialog.Close asChild><Button variant="outline">Cancel</Button></Dialog.Close>
 *         <Button>Save</Button>
 *       </Dialog.Footer>
 *     </Dialog.Content>
 *   </Dialog.Root>
 */
export const Dialog = { Root, Trigger, Content, Header, Title, Description, Body, Footer, Close };

/* The parts as named exports too. A Next.js Server Component cannot dot into a client module
   (`<Dialog.Root>` fails there), so it imports these: `<DialogRoot>`. */
export const DialogRoot = Dialog.Root;
export const DialogTrigger = Dialog.Trigger;
export const DialogContent = Dialog.Content;
export const DialogHeader = Dialog.Header;
export const DialogTitle = Dialog.Title;
export const DialogDescription = Dialog.Description;
export const DialogBody = Dialog.Body;
export const DialogFooter = Dialog.Footer;
export const DialogClose = Dialog.Close;
