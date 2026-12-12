import { useLayoutEffect } from '@custom-hooks/use-layout-effect';
import { type RefObject, useId, useState } from 'react';

const headings = 'h1, h2, h3, h4, h5, h6, [role="heading"]';
const modalHeadings = [
  '[data-slot="modal-header-title"] > [data-slot="text"]',
  ...headings.split(', ').map(heading => `[data-slot="modal-header-title"] ${heading}`),
].join(', ');
const dialogBoundary = '.rc-modal, [role="dialog"], [role="alertdialog"]';

export const useModalAccessibleName = (
  panelRef: RefObject<HTMLDivElement | null>,
  explicitName: boolean,
) => {
  const titleId = useId();
  const [name, setName] = useState<{ labelledBy?: string; label?: string }>({});

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const modal = panel?.closest('.rc-modal');
    if (!panel || !modal || explicitName) return;

    const belongsToModal = (element: HTMLElement) =>
      element.closest(dialogBoundary) === modal && !element.closest('[hidden], [aria-hidden="true"]');
    const findInPanel = (selector: string, value: (element: HTMLElement) => string | undefined) =>
      Array.from(panel.querySelectorAll<HTMLElement>(selector))
        .find(element => belongsToModal(element) && value(element)?.trim());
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
    const observer = new MutationObserver(update);
    observer.observe(panel, {
      childList: true,
      characterData: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['id', 'hidden', 'aria-hidden', 'data-modal-label'],
    });
    return () => {
      observer.disconnect();
      releaseId();
    };
  }, [explicitName, panelRef, titleId]);

  return name;
};
