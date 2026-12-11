import { PreviewScreenSize } from './website-preview.types';

/**
 * Design widths per device (px). These double as the minimum *fit width* required to offer
 * each device: a frame is only shown when the panel is wide enough to display it at full
 * size — we never scale/zoom the website down to fit (that just shrinks it like a screenshot
 * instead of letting its own responsive CSS reflow).
 */
export const FRAME_WIDTHS: Record<PreviewScreenSize, number> = {
  desktop: 1440,
  tablet: 768,
  mobile: 390,
};

/** Largest → smallest. Selector render order and the order we walk when falling back. */
export const SCREEN_SIZE_ORDER: PreviewScreenSize[] = ['desktop', 'tablet', 'mobile'];

/** Inset around the framed site (matches PreviewFrame's $x3 padding, both sides). */
export const FRAME_INSET = 48;

/**
 * Which device frames the given panel width can show without scaling, largest → smallest:
 *   • panel fits desktop (≥1440) → desktop is fluid (fills the panel) + tablet + mobile.
 *   • panel fits only tablet (≥768) → tablet + mobile (desktop hidden).
 *   • narrower than tablet → none: the selector hides and the site renders fully fluid.
 */
export const resolveAvailableSizes = (panelWidth: number): PreviewScreenSize[] => {
  const fitWidth = panelWidth - FRAME_INSET;
  if (fitWidth >= FRAME_WIDTHS.desktop) return ['desktop', 'tablet', 'mobile'];
  if (fitWidth >= FRAME_WIDTHS.tablet) return ['tablet', 'mobile'];
  return [];
};

/**
 * The desired size clamped to what currently fits. `null` means the panel is too narrow for
 * any frame, so the preview goes fully fluid. `desktop` is also rendered fluid (it fills the
 * panel); only `tablet`/`mobile` render at a fixed device width.
 */
export const resolveEffectiveSize = (
  desired: PreviewScreenSize,
  available: PreviewScreenSize[],
): PreviewScreenSize | null => {
  if (available.length === 0) return null;
  return available.includes(desired) ? desired : available[0];
};

/** The fixed device width to render at, or `null` for a fluid (full-width) frame. */
export const fixedFrameWidth = (size: PreviewScreenSize | null): number | null =>
  size === 'tablet' || size === 'mobile' ? FRAME_WIDTHS[size] : null;
