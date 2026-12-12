import './Modal.scss';

import { useLayoutEffect } from '@custom-hooks/use-layout-effect';
import { useMediaQuery } from '@custom-hooks/use-media-query';
import { useOnEscapeKyePress } from '@custom-hooks/use-on-escape-kye-press';
import { classNames } from '@helpers/classNames';
import { translationService } from '@services/translation.service';
import { deviceService } from '@services/device.service.ts';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import type { ModalOpts } from '@vanguard/Modal/ModalService';
import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { ModalCloseContext } from './ModalCloseContext';
import { ModalLifecycleContext } from './ModalLifecycleContext';
import { modalLayoutCss } from './modal-layout';
import { ModalResponse } from './ModalResponse';
import { defaultModalPresentation, ModalPresentationContext } from './ModalPresentationContext';
import { OverlayStackingService } from '../OverlayStacking/OverlayStackingService';
import { useModalAccessibleName } from './use-modal-accessible-name';

type Props = {
  children?: React.ReactNode;
  modalContentClassName?: string;
  /** Accessible name for a titleless dialog or custom chrome. */
  'aria-label'?: string;
  /** Id of the visible title when the host owns the heading. */
  'aria-labelledby'?: string;
  /** Set only when the host prevents interaction outside this dialog. Compact windows ignore it. */
  'aria-modal'?: boolean;
  disableOutsideClick?: boolean;
  /**
   * Close handler owned by the modal. When provided, the modal renders its own
   * close (✕) button and wires Esc / outside-click closing to it. Same
   * signature as the (deprecated) `ModalHeader` `closeFn`, so the `close`
   * injected by `ModalService` can be passed directly.
   */
  onClose?: (response?: ModalResponse<any>) => void;
  /** Render the built-in close button when `onClose` is set. Defaults to `true`. */
  showCloseButton?: boolean;
  /** Hide the built-in close button on mobile/tablet. Defaults to `false`. */
  hideCloseButtonOnMobile?: boolean;
  /** Close on Escape key press (topmost modal only). Defaults to `true`. */
  closeOnEsc?: boolean;
  /** Close on overlay / outside click. Defaults to `true`. */
  closeOnOutsideClick?: boolean;
  /**
   * Content rendered OUTSIDE the modal panel but inside the overlay, positioned
   * relative to the panel bounds (e.g. lightbox navigation arrows / counter).
   * Clicks on it do not trigger outside-click closing.
   */
  outerContent?: React.ReactNode;
  /**
   * What lies behind the content. `dimmed` (default): the usual dimmed page with the content on a surface panel.
   * `immersive`: the whole screen frosted under a dark pool, with the content straight on it and no panel; the
   * content is on dark, so its texts and buttons take their light colours (`onDark` buttons).
   */
  backdrop?: ModalBackdrop;
} & ModalOpts;

export type ModalBackdrop = 'dimmed' | 'immersive';

/**
 * Module-scoped LIFO registry of modals that opt into Esc-to-close. The Esc
 * key listener lives on `document`, so without this guard every stacked modal
 * would close on a single Esc press. Mount order follows open order, so the
 * last-registered token is the topmost modal and the only one allowed to close.
 */
const escStack: symbol[] = [];
const escElements = new Map<symbol, HTMLDivElement>();
const handledEscapeEvents = new WeakSet<KeyboardEvent>();
/** The service-managed window (`.modalRoot`) an Esc token renders in; `undefined` for standalone modals. */
const getEscOwner = (token: symbol | undefined) =>
  token && escElements.get(token)?.closest<HTMLElement>('.modalRoot')?.dataset.modalId;

/**
 * Component
 * ---------------------------------------------------------------------------------------------------------------------
 */
export const Modal = (props: Props) => {
  const lifecycle = useContext(ModalLifecycleContext);
  const modalElement = useRef<HTMLDivElement>(null);
  const panelElement = useRef<HTMLDivElement>(null);
  const label = props['aria-label']?.trim();
  const labelledBy = props['aria-labelledby']?.trim();
  const explicitName = !!(label || labelledBy);
  const automaticName = useModalAccessibleName(panelElement, explicitName);
  const titleId = labelledBy || (explicitName ? undefined : automaticName.labelledBy);
  const { allowCompact, isCompact, modalId, stacked, active } = useContext(ModalPresentationContext);
  const {
    children,
    className,
    modalPosition = 'top',
    testId,
    onOutsideClick,
    onContentClick,
    modalContentClassName,
    disableOutsideClick,
    backgroundColor,
    onClose,
    showCloseButton = true,
    hideCloseButtonOnMobile = false,
    closeOnEsc = true,
    closeOnOutsideClick = true,
    outerContent,
    backdrop = 'dimmed',
  } = props;
  let { fullscreen, width, maxWidth, minHeight } = props;

  /**
   * Default Fullscreen value
   */
  if (fullscreen === undefined) {
    fullscreen = deviceService.isMobile();
  }
  if (fullscreen) {
    // Reset width props on fullscreen mode
    width = undefined;
    minHeight = undefined;
    maxWidth = undefined;
  }

  useEffect(() => {
    if (modalId) lifecycle.registerFullscreen(modalId, !!fullscreen);
  }, [modalId, fullscreen, lifecycle]);

  /**
   * Close behavior
   */
  const hasManagedClose = !!onClose && showCloseButton;
  // Match Modal.scss's media('<tablet') for the built-in close.
  const hideManagedClose = useMediaQuery(hasManagedClose && hideCloseButtonOnMobile ? '(max-width: 1024px)' : 'not all');
  const shouldRenderCloseBtn = hasManagedClose && !hideManagedClose;
  const hasOuterContent = outerContent !== undefined;
  const managedCloseRef = useRef<HTMLDivElement>(null);
  const [managedCloseHidden, setManagedCloseHidden] = useState(false);

  useLayoutEffect(() => {
    const close = managedCloseRef.current;
    const panel = close?.parentElement;
    const button = close?.querySelector('button');
    if (!shouldRenderCloseBtn || !close || !panel || !button) {
      setManagedCloseHidden(false);
      return;
    }

    const ancestors: HTMLElement[] = [];
    for (let element: HTMLElement | null = button; element; element = element.parentElement) {
      ancestors.push(element);
    }

    const isHidden = () => {
      const visibility = getComputedStyle(button).visibility;
      return visibility === 'hidden' || visibility === 'collapse' ||
        ancestors.some((element) => getComputedStyle(element).display === 'none');
    };

    let hidden = isHidden();
    setManagedCloseHidden(hidden);
    const updateVisibility = (synchronous: boolean) => {
      const next = isHidden();
      if (next === hidden) return;
      hidden = next;
      if (synchronous) {
        // Observers run outside React events. Commit before the next paint.
        flushSync(() => setManagedCloseHidden(next));
      } else {
        setManagedCloseHidden(next);
      }
    };
    const afterObservation = () => updateVisibility(true);
    const afterPanelSignal = () => updateVisibility(false);
    const panelSignals = ['pointerdown', 'keydown', 'focusin'] as const;
    const closeSignals = ['transitionend', 'animationend'] as const;

    // Preserve the managed chrome on the server and first hydration render.
    // Read the CSS before paint and watch for host class or layout changes.
    const attributes = new MutationObserver(afterObservation);
    for (const element of ancestors) attributes.observe(element, { attributes: true });
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(afterObservation);
    resize?.observe(button);
    window.addEventListener('resize', afterObservation);
    for (const event of panelSignals) panel.addEventListener(event, afterPanelSignal, true);
    for (const event of closeSignals) close.addEventListener(event, afterPanelSignal);
    return () => {
      attributes.disconnect();
      resize?.disconnect();
      window.removeEventListener('resize', afterObservation);
      for (const event of panelSignals) panel.removeEventListener(event, afterPanelSignal, true);
      for (const event of closeSignals) close.removeEventListener(event, afterPanelSignal);
    };
  }, [shouldRenderCloseBtn, hasOuterContent]);
  const managedClose = !shouldRenderCloseBtn ? 'unavailable' : managedCloseHidden ? 'hidden-by-css' : 'visible';
  const shouldCloseOnEsc = !!onClose && closeOnEsc && (!stacked || active);
  const shouldCloseOnOutsideClick = !!onClose && closeOnOutsideClick;

  // Register this instance on the Esc stack while Esc-to-close is enabled.
  const escTokenRef = useRef<symbol>(Symbol('modal-esc'));
  useEffect(() => {
    if (!shouldCloseOnEsc) {
      return;
    }
    const token = escTokenRef.current;
    escStack.push(token);
    if (modalElement.current) escElements.set(token, modalElement.current);
    return () => {
      escElements.delete(token);
      const index = escStack.indexOf(token);
      if (index !== -1) {
        escStack.splice(index, 1);
      }
    };
  }, [shouldCloseOnEsc]);

  useOnEscapeKyePress(
    useCallback((event: KeyboardEvent) => {
      if (!shouldCloseOnEsc || !onClose || handledEscapeEvents.has(event)) {
        return;
      }
      // Only the topmost Esc-enabled modal reacts.
      const ownerId = modalId || modalElement.current?.closest<HTMLElement>('.modalRoot')?.dataset.modalId;
      const lastToken = escStack[escStack.length - 1];
      let isTopmost = lastToken === escTokenRef.current;
      // A standalone modal opened above the service windows keeps LIFO precedence.
      if (ownerId && lifecycle.isManagedEscape() && getEscOwner(lastToken)) {
        // Overlay order chooses the service window; DOM nesting chooses the one
        // Esc handler inside it, even when parent/child effects mount together.
        const tokens = escStack.filter((token) => getEscOwner(token) === ownerId);
        const topToken = tokens.reduce<symbol | undefined>((selected, token) => {
          if (selected && escElements.get(token)?.contains(escElements.get(selected)!)) return selected;
          return token;
        }, undefined);
        isTopmost = OverlayStackingService.getZIndex(ownerId) === OverlayStackingService.getTopmostZIndex('modal') && topToken === escTokenRef.current;
      }
      if (!isTopmost) {
        return;
      }
      handledEscapeEvents.add(event);
      onClose();
    }, [shouldCloseOnEsc, onClose, modalId, lifecycle]),
  );

  /**
   * Get Classes
   */
  const getContainerClassName = () => {
    const positionClass = `modal-position-${modalPosition}`;
    const fullscreenClass = fullscreen ? 'modal-fullscreen' : '';
    const backdropClass = backdrop === 'immersive' ? 'modal-backdrop-immersive' : '';
    return classNames(positionClass, fullscreenClass, backdropClass, className,
      allowCompact ? 'modal-compact-enabled' : '', isCompact ? 'modal-compact' : '', stacked ? 'modal-stacked' : '');
  };

  const getContentStyle = () => {
    return { width: width, maxWidth: maxWidth, backgroundColor: backgroundColor, minHeight };
  };

  /**
   * Return view
   * ---
   */
  const panel = (
    <div
      onClick={(e) => {
        if (!disableOutsideClick) {
          e.stopPropagation();
          onContentClick && onContentClick(e);
        }
      }}
      ref={panelElement}
      className={classNames('modal-content', modalContentClassName)}
      style={getContentStyle()}
    >
      {shouldRenderCloseBtn ? (
        <div ref={managedCloseRef} className={classNames('modal-close-btn', hideCloseButtonOnMobile ? 'modal-close-btn-hidden-mobile' : '')}>
          <Button
            testId={'modal-close-cta'}
            ariaLabel={translationService.get('Close').value}
            type={ButtonTypes.muted}
            size={ButtonSizes.large}
            icon={IconNames.close}
            rounded
            onDark={backdrop === 'immersive'}
            onClick={() => onClose?.()}
          />
        </div>
      ) : null}
      <ModalCloseContext.Provider value={managedClose}>{children}</ModalCloseContext.Provider>
    </div>
  );

  return (
    <ModalPresentationContext.Provider value={defaultModalPresentation}>
    <div
      ref={modalElement}
      role="dialog"
      aria-modal={props['aria-modal'] && !isCompact && (!stacked || active) ? true : undefined}
      aria-labelledby={titleId}
      aria-label={titleId ? label : label || automaticName.label || translationService.get(props.title || 'Dialog').value}
      onClick={(e) => {
        onOutsideClick && onOutsideClick(e);
        if (shouldCloseOnOutsideClick && onClose) {
          onClose();
        }
      }}
      style={allowCompact || stacked ? modalLayoutCss as React.CSSProperties : undefined}
      data-testid={testId}
      className={classNames('rc-modal', getContainerClassName())}
    >
      {!hasOuterContent ? (
        panel
      ) : (
        <div className={'modal-content-wrapper'}>
          {panel}
          <div className={'modal-outer-content'} onClick={(e) => e.stopPropagation()}>
            <ModalCloseContext.Provider value="unavailable">{outerContent}</ModalCloseContext.Provider>
          </div>
        </div>
      )}
    </div>
    </ModalPresentationContext.Provider>
  );
};
export type { Props as ModalProps };
