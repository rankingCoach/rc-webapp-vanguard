import { RefObject, useEffect, useMemo, useState } from 'react';
import { resolveAvailableSizes, resolveEffectiveSize } from '../screen-size';
import { PreviewScreenSize } from '../website-preview.types';

export interface ResponsiveScreenSize {
  /** Device options the panel is wide enough to offer (largest→smallest). Empty → too narrow for any frame. */
  availableSizes: PreviewScreenSize[];
  /** Desired size clamped to what fits; `null` when the panel is too narrow for any frame (→ fluid). */
  effectiveSize: PreviewScreenSize | null;
}

/**
 * Watches the preview panel width and decides which device frames fit *without scaling*, plus
 * which one to actually render given the user's desired size. The selector and the frame both
 * read from this so they never disagree about what's on screen.
 */
export const useResponsiveScreenSize = (
  containerRef: RefObject<HTMLElement | null>,
  desiredSize: PreviewScreenSize,
): ResponsiveScreenSize => {
  const [panelWidth, setPanelWidth] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setPanelWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, [containerRef]);

  return useMemo(() => {
    const availableSizes = resolveAvailableSizes(panelWidth);
    return { availableSizes, effectiveSize: resolveEffectiveSize(desiredSize, availableSizes) };
  }, [panelWidth, desiredSize]);
};
