import { RefObject, useEffect, useState } from 'react';

/**
 * True while the element is scrolled to the far end of its horizontal overflow, and also
 * when it has no horizontal overflow at all — there is nothing left to reach in that case.
 *
 * Drives the sticky-column divider in EntityListTable: the divider (and its shadow) only
 * carry meaning while columns are still hidden underneath the pinned column, so once the
 * pinned column sits in its natural place both fade out.
 */
export const useIsScrolledToHorizontalEnd = (scrollableRef: RefObject<HTMLElement | null>): boolean => {
  const [isScrolledToHorizontalEnd, setIsScrolledToHorizontalEnd] = useState(true);

  useEffect(() => {
    const scrollable = scrollableRef.current;
    if (!scrollable) return;

    const update = () => {
      const maxScrollLeft = scrollable.scrollWidth - scrollable.clientWidth;
      // Sub-pixel track widths leave scrollLeft a fraction short of the maximum, so the
      // last pixel of travel needs a tolerance or the end is never reported.
      setIsScrolledToHorizontalEnd(maxScrollLeft <= 1 || scrollable.scrollLeft >= maxScrollLeft - 1);
    };

    update();
    scrollable.addEventListener('scroll', update, { passive: true });

    // Two independent things change whether any overflow is left: the container resizing
    // (window resize, sidebar toggle, the md/lg breakpoint switching the table on) and the
    // content growing — the grid is `width: max-content`, so loading rows widens it while
    // the container stays put.
    const resizeObserver = new ResizeObserver(update);
    resizeObserver.observe(scrollable);
    if (scrollable.firstElementChild) resizeObserver.observe(scrollable.firstElementChild);

    return () => {
      scrollable.removeEventListener('scroll', update);
      resizeObserver.disconnect();
    };
  }, [scrollableRef]);

  return isScrolledToHorizontalEnd;
};
