"use client";

import { Children, cloneElement, isValidElement, use, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { cn } from "./cn";
import { composeRefs } from "./compose-refs";

type AnyProps = Record<string, unknown>;

const LAZY = Symbol.for("react.lazy");
type Lazy = { $$typeof: symbol; _payload: unknown; _init: (payload: unknown) => ReactNode };

/** An element a Server Component passed down (`<Dialog.Trigger asChild><Button/></Dialog.Trigger>` in a
 *  Next.js page) can reach a client component as a lazy reference rather than the element itself —
 *  `isValidElement` says no and `Children.only` throws. Read it as the element it stands for. */
export function resolveElement(node: ReactNode): ReactNode {
  const n = node as unknown as Lazy | null;
  if (!n || typeof n !== "object" || n.$$typeof !== LAZY) return node;
  const p = n._payload as PromiseLike<ReactNode> | null;
  return p && typeof p.then === "function" ? use(p) : n._init(n._payload);
}

/** `Children.toArray`, with lazy Server Component elements read as elements. */
export const childArray = (children: ReactNode): ReactNode[] => Children.toArray(children).map(resolveElement);

/** Merge a parent's props into its single child — what `asChild` does:
 *  `<Dialog.Trigger asChild><a href="#">Open</a></Dialog.Trigger>` renders the link with the trigger's behaviour. */
export function Slot({ children, ref, ...props }: HTMLAttributes<HTMLElement> & { children?: ReactNode; ref?: Ref<HTMLElement> }) {
  const child = Children.only(resolveElement(children));
  if (!isValidElement(child)) return null;
  const childProps = child.props as AnyProps;
  const merged: AnyProps = { ...props, ...childProps };
  for (const key of Object.keys(props)) {
    const p = (props as AnyProps)[key];
    const c = childProps[key];
    if (/^on[A-Z]/.test(key) && typeof p === "function" && typeof c === "function") {
      merged[key] = (...args: unknown[]) => { (c as (...a: unknown[]) => void)(...args); (p as (...a: unknown[]) => void)(...args); };
    } else if (key === "className") merged.className = cn(p as string, c as string);
    else if (key === "style") merged.style = { ...(p as object), ...(c as object) };
  }
  const childRef = (child as unknown as { props: { ref?: Ref<HTMLElement> } }).props.ref;
  merged.ref = ref || childRef ? composeRefs(ref, childRef) : undefined;
  return cloneElement(child, merged);
}
