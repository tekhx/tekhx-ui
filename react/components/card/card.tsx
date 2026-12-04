import type { HTMLAttributes, Ref } from "react";
import { cn } from "../../lib/cn";
import { Slot } from "../../lib/slot";

type DivProps = HTMLAttributes<HTMLDivElement> & { ref?: Ref<HTMLDivElement> };

export type CardRootProps = DivProps & {
  /** "outline" (default) a bordered surface; "elevated" adds the raised shadow; "subtle" a sunken band with no shadow. */
  variant?: "outline" | "elevated" | "subtle";
  /** Inner padding: "sm" 12/16px, "md" 20px (default). */
  size?: "sm" | "md";
  /** Hover and focus look for a card that is itself a link or button. On by default with `asChild`. */
  interactive?: boolean;
  /** Render the single child (an `<a>`, a router Link) as the card. */
  asChild?: boolean;
};

function Root({ variant = "outline", size = "md", interactive, asChild = false, className, ref, ...rest }: CardRootProps) {
  const props = {
    ...rest,
    className: cn("tx-card", className),
    "data-variant": variant,
    "data-size": size,
    "data-interactive": interactive ?? asChild ? "" : undefined,
  };
  if (asChild) return <Slot ref={ref as Ref<HTMLElement>} {...props} />;
  return <div ref={ref} {...props} />;
}

/** The top row: Title and Description on the left, an Action on the right. */
function Header({ className, ref, ...rest }: DivProps) {
  return <div ref={ref} className={cn("tx-card-header", className)} {...rest} />;
}

export type CardTitleProps = HTMLAttributes<HTMLHeadingElement> & {
  ref?: Ref<HTMLHeadingElement>;
  /** Render your own heading level instead: `<Card.Title asChild><h2>…</h2></Card.Title>`. Otherwise an `<h3>`. */
  asChild?: boolean;
};

function Title({ asChild, className, ref, ...rest }: CardTitleProps) {
  if (asChild) return <Slot ref={ref as Ref<HTMLElement>} className={cn("tx-card-title", className)} {...rest} />;
  return <h3 ref={ref} className={cn("tx-card-title", className)} {...rest} />;
}

function Description({ className, ref, ...rest }: HTMLAttributes<HTMLParagraphElement> & { ref?: Ref<HTMLParagraphElement> }) {
  return <p ref={ref} className={cn("tx-card-description", className)} {...rest} />;
}

/** Buttons or a menu at the right of the Header. */
function Action({ className, ref, ...rest }: DivProps) {
  return <div ref={ref} className={cn("tx-card-action", className)} {...rest} />;
}

function Content({ className, ref, ...rest }: DivProps) {
  return <div ref={ref} className={cn("tx-card-content", className)} {...rest} />;
}

/** The bottom row, for actions or a note. Separated by a hairline. */
function Footer({ className, ref, ...rest }: DivProps) {
  return <div ref={ref} className={cn("tx-card-footer", className)} {...rest} />;
}

/**
 * A surface that groups related content:
 *
 *   <Card.Root>
 *     <Card.Header><Card.Title>…</Card.Title><Card.Description>…</Card.Description><Card.Action>…</Card.Action></Card.Header>
 *     <Card.Content>…</Card.Content>
 *     <Card.Footer>…</Card.Footer>
 *   </Card.Root>
 */
export const Card = { Root, Header, Title, Description, Action, Content, Footer };
