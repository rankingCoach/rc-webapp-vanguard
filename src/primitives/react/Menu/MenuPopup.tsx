// Ported from @mui/material@9.5.0 Menu/Menu.js, Popover/Popover.js (MIT)

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { popoverPopupVars } from '../../core/popup-vars';
import { OriginH, OriginV, popoverPosition } from '../../core/position';
import { GROW_HIDDEN_TRANSFORM, growTransition } from '../../core/transition';
import { cx } from '../class-names';
import { ModalCloseReason, ModalHost } from '../Modal/ModalHost';
import { FocusSource, MenuList } from './MenuList';

export type { FocusSource };

export const PAPER_SHADOW_8 =
  '0px 5px 5px -3px rgba(0,0,0,0.2),0px 8px 10px 1px rgba(0,0,0,0.14),0px 3px 14px 2px rgba(0,0,0,0.12)';

export interface MenuPopupProps {
  open: boolean;
  anchorEl: HTMLElement | null;
  onClose: (event: React.SyntheticEvent | Event, reason: ModalCloseReason) => void;
  id?: string;
  anchorOrigin?: { vertical: OriginV; horizontal: OriginH };
  transformOrigin?: { vertical: OriginV; horizontal: OriginH };
  /** Popover root (`MuiPopover-root MuiMenu-root MuiModal-root`) props. */
  rootProps?: { className?: string; style?: React.CSSProperties } & Record<string, unknown>;
  paperProps?: { className?: string; style?: React.CSSProperties; ref?: React.Ref<HTMLDivElement> } & Record<
    string,
    unknown
  >;
  listProps?: { className?: string; style?: React.CSSProperties } & Record<string, unknown>;
  /** Focus the selected item (else the first enabled one) on open, like MUI `variant="selectedMenu"`. */
  autoFocusItem?: boolean;
  /**
   * MUI Menu `autoFocus` (default true): the menu manages initial focus (item, else the list) and the modal's own
   * auto-focus is off; false hands initial focus back to the modal (content root).
   */
  autoFocus?: boolean;
  focusSource?: FocusSource;
  disableListWrap?: boolean;
  marginThreshold?: number;
  disableScrollLock?: boolean;
  children: React.ReactNode;
}

/**
 * Menu popup = MUI Menu/Popover parity: ModalHost + Paper (elevation 8, Grow "auto" transition, positioned by the
 * core popover maths, repositioned on resize) + List with MUI MenuList keyboard (roving tab index, no-wrap option,
 * 500 ms typeahead). Tab closes it (`tabKeyDown`).
 */
export const MenuPopup = (props: MenuPopupProps) => {
  const {
    open,
    anchorEl,
    onClose,
    id,
    anchorOrigin = { vertical: 'top', horizontal: 'left' },
    transformOrigin = { vertical: 'top', horizontal: 'left' },
    rootProps,
    paperProps,
    listProps,
    autoFocusItem = true,
    autoFocus = true,
    focusSource = null,
    disableListWrap = false,
    marginThreshold = 16,
    disableScrollLock = false,
    children,
  } = props;
  const paperRef = useRef<HTMLDivElement | null>(null);
  // ModalHost portals its content one commit after `open` (MUI Portal timing): the enter effect waits for the paper.
  const [paperNode, setPaperNode] = useState<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const [exiting, setExiting] = useState(false);
  const wasOpen = useRef(open);

  if (wasOpen.current && !open && !exiting) setExiting(true);
  wasOpen.current = open;

  // The last position written per paper node. The browser serialises style values (transform-origin as "0px 0px"), so
  // comparing with what was written, not with `paper.style`, is what lets idle re-renders skip the write.
  const written = useRef<{
    paper: HTMLElement | null;
    top: string;
    left: string;
    origin: string;
    side: string;
    anchorWidth: string;
    availableHeight: string;
  }>({ paper: null, top: '', left: '', origin: '', side: '', anchorWidth: '', availableHeight: '' });
  const position = useCallback(() => {
    const paper = paperRef.current;
    if (!paper || !anchorEl) return;
    const anchorRect = anchorEl.getBoundingClientRect();
    const p = popoverPosition({
      anchorRect,
      element: { width: paper.offsetWidth, height: paper.offsetHeight },
      anchorOrigin,
      transformOrigin,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      marginThreshold,
    });
    // Idle re-renders write nothing: only a changed position touches the paper's style.
    const last =
      written.current.paper === paper
        ? written.current
        : { paper, top: '', left: '', origin: '', side: '', anchorWidth: '', availableHeight: '' };
    if (last.top !== p.top) paper.style.top = p.top;
    if (last.left !== p.left) paper.style.left = p.left;
    if (last.origin !== p.transformOrigin) paper.style.transformOrigin = p.transformOrigin;
    // UI SDK popup contract (values only; Vanguard's CSS does not read them): side, anchor width, room on that side.
    const vars = popoverPopupVars(
      anchorRect,
      { top: Number.parseFloat(p.top) || 0, height: paper.offsetHeight },
      window.innerHeight,
      marginThreshold ?? 0,
    );
    if (last.side !== vars.side) paper.setAttribute('data-side', vars.side);
    if (last.anchorWidth !== vars.anchorWidth) paper.style.setProperty('--anchor-width', vars.anchorWidth);
    if (last.availableHeight !== vars.availableHeight) {
      paper.style.setProperty('--available-height', vars.availableHeight);
    }
    written.current = {
      paper,
      top: p.top,
      left: p.left,
      origin: p.transformOrigin,
      side: vars.side,
      anchorWidth: vars.anchorWidth,
      availableHeight: vars.availableHeight,
    };
  }, [anchorEl, anchorOrigin, transformOrigin, marginThreshold]);
  // Callers pass anchorOrigin/transformOrigin as inline objects (Menu.tsx defaults), so `position` is a new function on
  // most renders. The effects read it through a ref: a re-render must not restart the Grow enter or re-add listeners.
  const positionRef = useRef(position);
  positionRef.current = position;

  // Enter: position, then run the Grow transition from the hidden state.
  // biome-ignore lint/correctness/useExhaustiveDependencies: paperNode rearms position + Grow when the paper attaches after open (pruning skips the enter on delayed attach; B log "MenuPopup committed paper")
  useLayoutEffect(() => {
    const paper = paperRef.current;
    if (!open || !paper) return;
    positionRef.current();
    paper.style.opacity = '0';
    paper.style.transform = GROW_HIDDEN_TRANSFORM;
    void paper.offsetHeight; // reflow so the transition starts from the hidden styles
    paper.style.transition = growTransition('enter', paper.clientHeight);
    paper.style.opacity = '1';
    paper.style.transform = 'none';
  }, [open, paperNode]);

  // Exit: reverse Grow, unmount when done.
  useLayoutEffect(() => {
    const paper = paperRef.current;
    if (!exiting || !paper) return undefined;
    paper.style.transition = growTransition('exit', paper.clientHeight);
    paper.style.opacity = '0';
    paper.style.transform = GROW_HIDDEN_TRANSFORM;
    const duration = parseInt(paper.style.transition.split(' ')[1], 10) || 0;
    const t = setTimeout(() => setExiting(false), duration);
    return () => clearTimeout(t);
  }, [exiting]);

  // MUI Popover re-positions after every render while open (Popover.js `useEffect` without deps), so a parent re-render
  // after the anchor moved puts the paper back on the anchor.
  useEffect(() => {
    if (open) position();
  });

  // The paper can grow after its first positioning when content arrives late (item icons are inline SVGs that load
  // asynchronously). MUI's paper is re-positioned by a later render; nothing guarantees one here, so the own paper
  // re-positions on its own resize while open. Position writes change top/left/transform-origin only, never the paper's
  // size, so this cannot loop; an unchanged position writes nothing (see `written`).
  useEffect(() => {
    if (!open || !paperNode || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => positionRef.current());
    observer.observe(paperNode);
    return () => observer.disconnect();
  }, [open, paperNode]);

  useEffect(() => {
    if (!open) return undefined;
    const onResize = () => positionRef.current();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [open]);

  // Tab closes the menu (MUI Menu's handleListKeyDown); everything else is MenuList's.
  const handleListKeyDown = (event: React.KeyboardEvent<HTMLUListElement>) => {
    (listProps?.onKeyDown as React.KeyboardEventHandler<HTMLUListElement> | undefined)?.(event);
    if (event.key === 'Tab' && !(event.ctrlKey || event.metaKey || event.altKey)) {
      event.preventDefault();
      onClose(event, 'tabKeyDown');
    }
  };

  const { className: rootClass, style: rootStyle, ...rootRest } = rootProps ?? {};
  const { className: paperClass, style: paperStyle, ref: paperRefProp, ...paperRest } = paperProps ?? {};
  const { className: listClass, style: listStyle, onKeyDown: _ok, ...listRest } = listProps ?? {};

  const setPaperRef = useCallback(
    (node: HTMLDivElement | null) => {
      paperRef.current = node;
      setPaperNode(node);
      if (typeof paperRefProp === 'function') paperRefProp(node);
      else if (paperRefProp) (paperRefProp as React.RefObject<HTMLDivElement | null>).current = node;
    },
    [paperRefProp],
  );

  return (
    <ModalHost
      open={open}
      exiting={exiting}
      onClose={onClose}
      id={id}
      disableScrollLock={disableScrollLock}
      // MUI Menu: `disableAutoFocus={autoFocus}` on its Popover (the menu list moves focus itself).
      disableAutoFocus={autoFocus}
      className={cx('MuiPopover-root', 'MuiMenu-root', rootClass ?? '')}
      style={rootStyle}
      backdropStyle={{ opacity: open ? 1 : 0, transition: 'opacity 225ms cubic-bezier(0.4, 0, 0.2, 1) 0ms' }}
      data-slot="menu-popup"
      data-vg-core=""
      data-open={open ? '' : undefined}
      {...rootRest}
    >
      <div
        className={cx(
          'MuiPaper-root',
          'MuiPaper-elevation',
          'MuiPaper-rounded',
          'MuiPaper-elevation8',
          'MuiPopover-paper',
          'MuiMenu-paper',
          paperClass,
        )}
        tabIndex={-1}
        data-slot="menu-paper"
        data-vg-core=""
        ref={setPaperRef}
        style={{
          ['--Paper-shadow' as string]: PAPER_SHADOW_8,
          opacity: 0,
          transform: GROW_HIDDEN_TRANSFORM,
          ...paperStyle,
        }}
        {...paperRest}
      >
        <MenuList
          className={cx('MuiMenu-list', listClass ?? '')}
          ref={listRef}
          style={listStyle}
          autoFocusItem={open && autoFocus && autoFocusItem}
          autoFocus={open && autoFocus}
          focusSource={focusSource}
          disableListWrap={disableListWrap}
          onKeyDown={handleListKeyDown}
          {...listRest}
        >
          {children}
        </MenuList>
      </div>
    </ModalHost>
  );
};
