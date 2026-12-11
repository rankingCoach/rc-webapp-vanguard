import styles from './SelectionActionsOverlay.module.scss';
import React, { RefObject } from 'react';
import { ElementRect } from '../editor-bridge.types';

export interface SelectionActionsOverlayProps {
  /** The framed iframe — its own box turns the iframe-viewport rect into parent-viewport coordinates. */
  iframeRef: RefObject<HTMLIFrameElement | null>;
  /** The selection's live rect in iframe-viewport coordinates, or null when nothing is selected. */
  selectionRect: ElementRect | null;
  /** The floating chrome to anchor above (or below) the selection ring — typically the actions bar. */
  children: React.ReactNode;
}

// The selection ring is inflated by ~9px (4px gap + 5px border); clear that plus a little breathing room.
const RING_CLEARANCE = 14;
// Below this much room above the element we flip the bar to sit below it instead.
const MIN_ROOM_ABOVE = 44;
// Never let the bar hug the iframe's left edge — keep at least this inset inside the frame.
const MIN_LEFT_INSET = 8;

/**
 * Anchors floating chrome just above the in-iframe selection ring. The bridge reports the element's
 * rect in IFRAME-viewport coordinates; combining it with the iframe's own box gives a parent-viewport
 * position. The chrome is `position: fixed` in the parent (it's app chrome, the ring lives in the
 * iframe) and tracks the ring via the streamed `selectionRect`. When there isn't room above (the
 * element sits near the top of the iframe), the bar drops below the selection instead.
 *
 * Extracted from `BridgeHarness` so both the Storybook harness and the shared `WebsitePreview` anchor
 * the bar identically. Renders nothing until there's a rect to anchor to.
 */
export const SelectionActionsOverlay = (props: SelectionActionsOverlayProps) => {
  const { iframeRef, selectionRect, children } = props;

  const frameBox = iframeRef.current?.getBoundingClientRect();
  if (!selectionRect || !frameBox) return null;

  const elementTop = frameBox.top + selectionRect.top;
  const roomAbove = selectionRect.top > MIN_ROOM_ABOVE;
  const left = Math.max(frameBox.left + MIN_LEFT_INSET, frameBox.left + selectionRect.left);

  const anchor: React.CSSProperties = roomAbove
    ? { left, top: elementTop, transform: `translateY(calc(-100% - ${RING_CLEARANCE}px))` }
    : { left, top: elementTop + selectionRect.height + RING_CLEARANCE };

  return (
    <div className={styles.selectionActionsOverlay} style={anchor}>
      {children}
    </div>
  );
};
