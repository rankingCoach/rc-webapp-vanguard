import styles from './Menu.module.scss';
import { uuidv4 } from '@helpers/generate-uid';
import type { MenuProps as MuiMenuProps } from '@mui/material';
import type { VanguardLegacyMenuProps } from '@vanguard/_internal/mui-legacy-props';
import { mapLegacyModalAliases, mapLegacySlots } from '@vanguard/_internal/mui-slot-compat';
import { MenuItem, MenuItemProps } from '@vanguard/MenuItem/MenuItem';
import { OVERLAY_BASE_Z_INDEX, OverlayStackingService } from '@vanguard/OverlayStacking/OverlayStackingService';
import React, { useEffect, useRef, useState } from 'react';
import { useThemeDefaultProps } from '../_internal/theme-default-props';
import { warnIgnoredMuiProps } from '../_internal/warn-ignored-mui-props';
import type { OpenChangeHandler } from '../../primitives/core/change-details';
import { type MenuOpenChangeDetails, MenuPopupPart, MenuRoot, MenuTrigger } from './MenuParts';

export type MenuItemConfig = MenuItemProps & {
  key?: React.Key;
};

export type MenuProps = {
  testId?: string;
  items?: MenuItemConfig[];
  width?: React.CSSProperties['width'];
  height?: React.CSSProperties['height'];
  maxWidth?: React.CSSProperties['maxWidth'];
  maxHeight?: React.CSSProperties['maxHeight'];
} & Omit<MuiMenuProps, 'children' | 'onClose'> &
  VanguardLegacyMenuProps & {
    children?: React.ReactNode;
    /** 5.0 (replaces `onClose`): called with the next open state and why (`escape-key`, `outside-press`, `focus-out`). */
    onOpenChange?: OpenChangeHandler<MenuOpenChangeDetails>;
  };

/**
 * Props (after legacy-slot mapping) the own-core Menu models. MUI out (2026-11-29): any other key, slot or slot content
 * (0 real uses) is ignored with a dev warning.
 */
const OWN_MENU_PROPS = new Set([
  'open',
  'anchorEl',
  'onOpenChange',
  'anchorOrigin',
  'transformOrigin',
  'id',
  'slotProps',
  'slots',
  'autoFocus',
  'disableAutoFocusItem',
  'ref',
]);
const OWN_MENU_SLOTS = new Set(['paper', 'root', 'list']);

/** Slot-object keys the own popup renders like MUI; anything else (elevation, disablePadding, sx, ...) is ignored. */
const isModelledSlotKey = (key: string) =>
  key === 'className' ||
  key === 'style' ||
  key === 'ref' ||
  key === 'id' ||
  key.startsWith('data-') ||
  key.startsWith('aria-') ||
  /^on[A-Z]/.test(key);
const isModelledSlot = (slot: unknown) =>
  slot === undefined || (typeof slot === 'object' && slot !== null && Object.keys(slot).every(isModelledSlotKey));

const MenuMonolith = (inProps: MenuProps) => {
  // MUI's useThemeProps semantics without importing MUI (src/core/_internal/theme-default-props.ts, option 5.3).
  const { testId, items, children, width, height, maxWidth, maxHeight, disableEscapeKeyDown, ...rest } =
    useThemeDefaultProps(inProps as unknown as Record<string, unknown>, 'MuiMenu') as unknown as MenuProps;
  const mapped = mapLegacySlots(
    mapLegacyModalAliases(rest),
    { MenuListProps: 'list', PaperProps: 'paper', TransitionProps: 'transition', BackdropProps: 'backdrop' },
    { TransitionComponent: 'transition', BackdropComponent: 'backdrop' },
  );
  const sizeStyle = width || height || maxWidth || maxHeight ? { width, height, maxWidth, maxHeight } : undefined;

  /**
   * Menu popper stacking
   * -------
   * MUI's Menu portals to <body> pinned to the static `theme.zIndex.modal`
   * (1300), so inside a stacked modal/drawer it paints *behind* the surface
   * that opened it. `open` is controlled by the caller, so we mirror it into
   * an effect: register a 'popover' slot while open, release it on close —
   * same pattern as the Select dropdown in InputBase.
   */
  const menuIdRef = useRef<string>(`menu-${uuidv4()}`);
  const [menuZIndex, setMenuZIndex] = useState(OVERLAY_BASE_Z_INDEX);

  useEffect(() => {
    if (rest.open) {
      setMenuZIndex(OverlayStackingService.register(menuIdRef.current, 'popover'));
    } else {
      OverlayStackingService.unregister(menuIdRef.current);
      setMenuZIndex(OVERLAY_BASE_Z_INDEX);
    }
    return () => OverlayStackingService.unregister(menuIdRef.current);
  }, [rest.open]);

  // MUI out (2026-11-29): collect what the own popup does not model, warn once per key, and render without it.
  const ignored: string[] = [];
  for (const [key, value] of Object.entries(mapped))
    if (!OWN_MENU_PROPS.has(key) && value !== undefined) ignored.push(key);
  for (const [key, value] of Object.entries((mapped.slots ?? {}) as Record<string, unknown>))
    if (value !== undefined) ignored.push(`slots.${key}`);
  for (const [key, value] of Object.entries((mapped.slotProps ?? {}) as Record<string, unknown>))
    if (!OWN_MENU_SLOTS.has(key) && value !== undefined) ignored.push(`slotProps.${key}`);
  const modelledSlot = (name: string, slot: unknown) => {
    if (typeof slot === 'function') {
      ignored.push(`slotProps.${name}(function)`);
      return undefined;
    }
    if (!slot || typeof slot !== 'object') return undefined;
    const entries = Object.entries(slot as Record<string, unknown>);
    for (const [key] of entries) if (!isModelledSlotKey(key)) ignored.push(`slotProps.${name}.${key}`);
    return Object.fromEntries(entries.filter(([key]) => isModelledSlotKey(key))) as Record<string, unknown>;
  };
  // Preserve the existing whole-style replacement when a caller supplies paper.style (size props use the caller's
  // slotProps.paper, not the legacy PaperProps alias).
  const paper = modelledSlot('paper', sizeStyle ? rest.slotProps?.paper : mapped.slotProps?.paper);
  const list = modelledSlot('list', mapped.slotProps?.list);
  const root = modelledSlot('root', mapped.slotProps?.root);
  warnIgnoredMuiProps('Menu', ignored);

  const ownPaper = sizeStyle ? { style: sizeStyle, ...paper } : paper;
  const { className: rootClass, ...rootRest } = (root ?? {}) as { className?: string } & Record<string, unknown>;

  const children_ = items
    ? items.map(({ key, ...itemProps }, index) => <MenuItem key={key ?? index} {...itemProps} />)
    : children;

  // Group B: the own core renders Menu (MenuPopup = ModalHost + Paper + Grow + MenuList), which covers every Menu call
  // in rc-webapp (anchorEl/open/onClose/items/anchorOrigin/transformOrigin/PaperProps/size, plan §31).
  // Arch stream gap 1 (plan §41.4): the monolith is its own parts, Root + Popup + Item, with the same props as before.
  return (
    <MenuRoot
      open={Boolean(rest.open)}
      anchorEl={(typeof rest.anchorEl === 'function' ? rest.anchorEl() : rest.anchorEl) as HTMLElement | null}
      onOpenChange={(next, details) => {
        if (disableEscapeKeyDown && details.reason === 'escape-key') return;
        rest.onOpenChange?.(next, details);
      }}
    >
      <MenuPopupPart
        id={rest.id}
        // MUI 9.5 Menu's own defaults (not Popover's): hang below the anchor, grow from the top-left corner.
        anchorOrigin={(rest.anchorOrigin ?? { vertical: 'bottom', horizontal: 'left' }) as never}
        transformOrigin={(rest.transformOrigin ?? { vertical: 'top', horizontal: 'left' }) as never}
        autoFocus={rest.autoFocus !== false}
        autoFocusItem={!rest.disableAutoFocusItem}
        rootProps={{
          'data-testid': testId,
          ...(rest.ref ? { ref: rest.ref } : {}),
          ...rootRest,
          style: { ...(rootRest.style as React.CSSProperties | undefined), zIndex: menuZIndex },
          className: [styles.menu, rootClass].filter(Boolean).join(' '),
        }}
        paperProps={ownPaper as never}
        listProps={list as never}
      >
        {children_}
      </MenuPopupPart>
    </MenuRoot>
  );
};

/**
 * `Menu`: the drop-in monolith (same props, same DOM) plus its compound parts as plain static members (UI SDK anatomy,
 * plan §41.3, watchdog ruling (a)): `Menu.Root`, `Menu.Trigger`, `Menu.Popup`, `Menu.Item`.
 */
export const Menu = Object.assign(MenuMonolith, {
  Root: MenuRoot,
  Trigger: MenuTrigger,
  Popup: MenuPopupPart,
  Item: MenuItem,
});
