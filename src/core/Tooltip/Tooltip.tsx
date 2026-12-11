import React from 'react';
import type { RenderProp } from '../../primitives/react/render-element';
import {
  Tooltip as TooltipPrimitive,
  type TooltipProps as TooltipPrimitiveProps,
} from '../../primitives/react/Tooltip/Tooltip';

/**
 * Tooltip compound parts (arch stream gap 1, plan §41.7; UI SDK anatomy): `Tooltip.Root`, `Tooltip.Trigger`,
 * `Tooltip.Popup`, `Tooltip.Arrow`, over the existing own primitive (the one `Popover` uses; Popover is unchanged).
 * The parts are declarative: Root reads its Trigger / Popup / Arrow children and renders the primitive with the props
 * they carry, so the DOM is the primitive's (pinned by _Tooltip.parts.differential.spec). Controlled like the
 * primitive: `open` on Root decides; there is no hover-driven open state.
 */
type PrimitiveSlots = NonNullable<TooltipPrimitiveProps['slotProps']>;
type SlotProps = { className?: string; style?: React.CSSProperties } & Record<string, unknown>;

export interface TooltipRootProps
  extends Pick<
    TooltipPrimitiveProps,
    'open' | 'placement' | 'classes' | 'disableInteractive' | 'describeChild' | 'id'
  > {
  /** The popper element and the transition (the surface and the arrow take their props on Popup / Arrow). */
  slotProps?: Pick<PrimitiveSlots, 'popper' | 'transition'>;
  /** Exactly one `Tooltip.Trigger` and one `Tooltip.Popup` (fragments are fine). */
  children: React.ReactNode;
}

export type TooltipTriggerProps = Omit<React.HTMLAttributes<HTMLElement>, 'children'> & {
  /** An element is used as is; text gets a default `<button type="button">`. */
  children?: React.ReactNode;
  /** Swap the element: an element (its own props, ref and handlers are kept) or a function of (props, state). */
  render?: RenderProp<{ open: boolean }>;
} & Record<`data-${string}`, unknown>;

export type TooltipPopupProps = SlotProps & {
  /** The tooltip content; a `Tooltip.Arrow` among it turns the arrow on. */
  children?: React.ReactNode;
};

export type TooltipArrowProps = SlotProps;

const misplaced = (part: string) => (): never => {
  throw new Error(
    `Vanguard: <Tooltip.${part}> must be a direct child of <Tooltip.Root> (or of Tooltip.Popup for Arrow).`,
  );
};

/** Marker parts: Root reads them; rendered anywhere else they throw. */
export const TooltipTrigger = misplaced('Trigger') as (props: TooltipTriggerProps) => React.ReactElement;
export const TooltipPopup = misplaced('Popup') as (props: TooltipPopupProps) => React.ReactElement;
export const TooltipArrow = misplaced('Arrow') as (props: TooltipArrowProps) => React.ReactElement;

/** Root's children with fragments opened. */
const flatten = (children: React.ReactNode): React.ReactNode[] =>
  React.Children.toArray(children).flatMap((child) =>
    React.isValidElement(child) && child.type === React.Fragment
      ? flatten((child.props as { children?: React.ReactNode }).children)
      : [child],
  );

const isPart = <P,>(node: React.ReactNode, part: (props: P) => React.ReactElement): node is React.ReactElement<P> =>
  React.isValidElement(node) && node.type === part;

/** The trigger element the primitive clones (it merges its aria wiring and listeners into the element's props). */
const triggerElement = (
  { render, children }: TooltipTriggerProps,
  open: boolean,
): React.ReactElement<Record<string, unknown>> => {
  if (typeof render === 'function')
    return render({ children }, { open }) as React.ReactElement<Record<string, unknown>>;
  if (React.isValidElement(render)) {
    const own = (render.props as { children?: React.ReactNode }).children;
    const element = render as React.ReactElement<Record<string, unknown>>;
    return own === undefined ? React.cloneElement(element, undefined, children) : element;
  }
  if (React.isValidElement(children)) return children as React.ReactElement<Record<string, unknown>>;
  return <button type="button">{children}</button>;
};

/** Popup content without the Arrow; a single child is passed as itself (a string title stays a string: aria-label). */
const titleOf = (children: React.ReactNode) => {
  const content = React.Children.toArray(children).filter((node) => !isPart(node, TooltipArrow));
  return content.length === 1 ? content[0] : content;
};

export const TooltipRoot = ({ slotProps, children, ...rootProps }: TooltipRootProps) => {
  const nodes = flatten(children);
  const trigger = nodes.find((node) => isPart(node, TooltipTrigger));
  const popup = nodes.find((node) => isPart(node, TooltipPopup));
  if (!trigger || !popup) {
    throw new Error('Vanguard: <Tooltip.Root> needs one <Tooltip.Trigger> and one <Tooltip.Popup>.');
  }
  const { render, children: triggerChildren, ...triggerRest } = trigger.props as TooltipTriggerProps;
  const { children: content, ...popupRest } = popup.props as TooltipPopupProps;
  const arrow = React.Children.toArray(content).find((node) => isPart(node, TooltipArrow));
  return (
    <TooltipPrimitive
      {...rootProps}
      {...triggerRest}
      title={titleOf(content)}
      arrow={Boolean(arrow)}
      slotProps={{ ...slotProps, tooltip: popupRest, ...(arrow ? { arrow: arrow.props as SlotProps } : {}) }}
    >
      {triggerElement({ render, children: triggerChildren }, Boolean(rootProps.open))}
    </TooltipPrimitive>
  );
};

/** `Tooltip`: the parts only (there is no monolith; `Popover` stays the ready-made tooltip). Plain object, no Proxy. */
export const Tooltip = {
  Root: TooltipRoot,
  Trigger: TooltipTrigger,
  Popup: TooltipPopup,
  Arrow: TooltipArrow,
};
