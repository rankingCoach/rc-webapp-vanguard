import { useLayoutEffect } from '@custom-hooks/use-layout-effect';
import { type RefObject, useId, useState } from 'react';

const headings = 'h1, h2, h3, h4, h5, h6, [role="heading"]';
const modalHeadings = [
  '[data-slot="modal-header-title"] > [data-slot="text"]',
  ...headings.split(', ').map(heading => `[data-slot="modal-header-title"] ${heading}`),
].join(', ');
const dialogBoundary = '.rc-modal, [role="dialog"], [role="alertdialog"]';
const nameSources = `${modalHeadings}, ${headings}, [data-modal-label]`;

export const useModalAccessibleName = (
  panelRef: RefObject<HTMLDivElement | null>,
  explicitName: boolean,
) => {
  const titleId = useId();
  const [name, setName] = useState<{ labelledBy?: string; label?: string }>({});

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const modal = panel?.closest('.rc-modal');
    const view = panel?.ownerDocument.defaultView;
    if (!panel || !modal || !view || explicitName) return;

    const isRendered = (element: HTMLElement) => {
      if (element.closest('[hidden], [aria-hidden="true"]')) return false;
      const { visibility } = view.getComputedStyle(element);
      if (visibility === 'hidden' || visibility === 'collapse') return false;
      for (let ancestor: HTMLElement | null = element; ancestor; ancestor = ancestor.parentElement) {
        if (view.getComputedStyle(ancestor).display === 'none') return false;
      }
      return true;
    };
    const findInPanel = (selector: string, value: (element: HTMLElement) => string | undefined) =>
      Array.from(panel.querySelectorAll<HTMLElement>(selector)).find(element =>
        element.closest(dialogBoundary) === modal && value(element)?.trim() && isRendered(element),
      );
    const findHeading = (selector: string) => findInPanel(selector, element => element.textContent ?? undefined);
    let assignedTitle: HTMLElement | undefined;

    const releaseId = () => {
      if (assignedTitle?.id === titleId) assignedTitle.removeAttribute('id');
      assignedTitle = undefined;
    };
    const update = () => {
      const explicitFallback = findInPanel('[data-modal-label]', element => element.dataset.modalLabel)?.dataset.modalLabel;
      const title = findHeading(modalHeadings) ?? (explicitFallback ? undefined : findHeading(headings));
      if (assignedTitle && assignedTitle !== title) releaseId();
      if (title && !title.id) {
        title.id = titleId;
        assignedTitle = title;
      }

      const labelledBy = title?.id;
      const label = labelledBy ? undefined : explicitFallback;
      setName(previous => previous.labelledBy === labelledBy && previous.label === label ? previous : { labelledBy, label });
    };

    update();
    const observer = new MutationObserver(records => {
      const mayAffectName = records.some(({ attributeName, target }) =>
        (attributeName !== 'class' && attributeName !== 'style') ||
        (target instanceof Element && (target.matches(nameSources) || target.querySelector(nameSources))),
      );
      if (mayAffectName) update();
    });
    observer.observe(modal, {
      childList: true,
      characterData: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['id', 'hidden', 'aria-hidden', 'data-modal-label', 'class', 'style'],
    });
    view.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      view.removeEventListener('resize', update);
      releaseId();
    };
  }, [explicitName, panelRef, titleId]);

  return name;
};
