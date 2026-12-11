import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { type ChangeDetails, detailsFromEvent, type OpenChangeHandler } from '../../primitives/core/change-details';
import { MenuPopup, MenuPopupProps } from '../../primitives/react/Menu/MenuPopup';
import { RenderProp, renderPartElement } from '../../primitives/react/render-element';

/**
 * Menu compound parts (arch stream gap 1, plan §41; UI SDK anatomy). Additive: the parts ARE the elements the Menu
 * already renders (Popup = MenuPopup with slots `menu-popup` / `menu-paper` / `menu-list`, Item = MenuItem with
 * `menu-option`); Trigger is the only new element (opt-in, slot `menu-trigger`). `Menu` (the monolith) is itself
 * Root + Popup + Item, so its DOM is unchanged (pinned by _Menu.parts.differential.spec).
 */

/** Why the open state changes (5.0: ui-sdk vocabulary, `ChangeDetails` with native event, source and `cancel()`). */
export type MenuOpenChangeReason = 'trigger-press' | 'escape-key' | 'outside-press' | 'focus-out';
export type MenuOpenChangeDetails = ChangeDetails<MenuOpenChangeReason>;

interface MenuRootContextValue {
  open: boolean;
  setOpen: (open: boolean, details: MenuOpenChangeDetails) => void;
  anchorEl: HTMLElement | null;
  setTriggerEl: (node: HTMLElement | null) => void;
}

const MenuRootContext = createContext<MenuRootContextValue | null>(null);

const useMenuRoot = (part: string) => {
  const context = useContext(MenuRootContext);
  if (!context) throw new Error(`Vanguard: <${part}> must be rendered inside <Menu.Root>.`);
  return context;
};

export interface MenuRootProps {
  /** Controlled open state. */
  open?: boolean;
  /** Initial open state when uncontrolled. */
  defaultOpen?: boolean;
  /** Called with the next open state and why it changes; `details.cancel()` keeps an uncontrolled menu as it is. */
  onOpenChange?: OpenChangeHandler<MenuOpenChangeDetails>;
  /** Anchor element; defaults to the Menu.Trigger. */
  anchorEl?: HTMLElement | null;
  children?: React.ReactNode;
}

/** State and context only: renders no element. */
export const MenuRoot = ({ open, defaultOpen = false, onOpenChange, anchorEl, children }: MenuRootProps) => {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const [triggerEl, setTriggerEl] = useState<HTMLElement | null>(null);
  const isOpen = open ?? uncontrolledOpen;
  const setOpen = useCallback(
    (next: boolean, details: MenuOpenChangeDetails) => {
      onOpenChange?.(next, details);
      if (open === undefined && !details.canceled) setUncontrolledOpen(next);
    },
    [open, onOpenChange],
  );
  const value = useMemo(
    () => ({ open: isOpen, setOpen, anchorEl: anchorEl ?? triggerEl, setTriggerEl }),
    [isOpen, setOpen, anchorEl, triggerEl],
  );
  return <MenuRootContext.Provider value={value}>{children}</MenuRootContext.Provider>;
};

export type MenuTriggerProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  children?: React.ReactNode;
  /** Swap the element: an element (props merged in) or a function of (props, state). */
  render?: RenderProp<{ open: boolean }>;
};

/** Toggles the menu and anchors it. A consumer onClick runs first; `preventDefault()` there skips the toggle. */
export const MenuTrigger = ({ render, onClick, children, ...rest }: MenuTriggerProps) => {
  const context = useMenuRoot('Menu.Trigger');
  const partProps = {
    type: 'button',
    'aria-haspopup': 'menu',
    'aria-expanded': context.open,
    ...rest,
    'data-slot': 'menu-trigger',
    'data-open': context.open ? '' : undefined,
    children,
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      if (!event.defaultPrevented)
        context.setOpen(!context.open, detailsFromEvent('trigger-press', event) as MenuOpenChangeDetails);
    },
  };
  return renderPartElement('button', partProps, render, { open: context.open }, context.setTriggerEl);
};

export type MenuPopupPartProps = Omit<MenuPopupProps, 'open' | 'anchorEl' | 'onClose'>;

/** The popup (root, paper, list): MenuPopup fed by Menu.Root. */
export const MenuPopupPart = (props: MenuPopupPartProps) => {
  const context = useMenuRoot('Menu.Popup');
  return (
    <MenuPopup
      {...props}
      open={context.open}
      anchorEl={context.anchorEl}
      onClose={(event, reason) => context.setOpen(false, detailsFromEvent(reason, event) as MenuOpenChangeDetails)}
    />
  );
};
