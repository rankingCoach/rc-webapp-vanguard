/**
 * UI SDK popup contract (framework-free): the values every popup exposes to CSS, so consumer styles can size a
 * popup from its anchor and the room it has, without measuring:
 * - `--anchor-width`: the anchor's width.
 * - `--available-height`: the vertical room on the side the popup opens to.
 * - `side`: that side (`data-side`).
 * Vanguard sets these; its own styles do not consume them (that would change pixels and needs a sweep).
 */
export type PopupSide = 'top' | 'bottom' | 'left' | 'right';

export interface PopupVars {
  side: PopupSide;
  anchorWidth: string;
  availableHeight: string;
}

interface AnchorRect {
  top: number;
  bottom: number;
  width: number;
}

const px = (value: number) => `${Math.max(0, Math.round(value * 100) / 100)}px`;

/** `bottom-start` → `bottom`. */
export const sideOfPlacement = (placement: string): PopupSide => {
  const side = placement.split('-')[0];
  return side === 'top' || side === 'left' || side === 'right' ? side : 'bottom';
};

/**
 * Popper model (placement relative to the anchor): the room below / above the anchor, or the whole viewport height
 * for a side placement.
 */
export const anchoredPopupVars = (anchor: AnchorRect, placement: string, viewportHeight: number): PopupVars => {
  const side = sideOfPlacement(placement);
  const room = side === 'bottom' ? viewportHeight - anchor.bottom : side === 'top' ? anchor.top : viewportHeight;
  return { side, anchorWidth: px(anchor.width), availableHeight: px(room) };
};

/**
 * Popover model (origins, clamped `marginThreshold` inside the viewport, may overlap the anchor): the popup is on
 * the top side only when it ends above the anchor; otherwise the room runs from the popup's top to the margin.
 */
export const popoverPopupVars = (
  anchor: AnchorRect,
  popup: { top: number; height: number },
  viewportHeight: number,
  marginThreshold: number,
): PopupVars => {
  const above = popup.top < anchor.top && popup.top + popup.height <= anchor.top;
  return above
    ? { side: 'top', anchorWidth: px(anchor.width), availableHeight: px(anchor.top - marginThreshold) }
    : {
        side: 'bottom',
        anchorWidth: px(anchor.width),
        availableHeight: px(viewportHeight - popup.top - marginThreshold),
      };
};
