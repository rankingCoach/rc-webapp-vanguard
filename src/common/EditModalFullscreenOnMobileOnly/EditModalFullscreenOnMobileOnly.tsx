import styles from './EditModalFullscreenOnMobileOnly.module.scss';
import { breakpoints } from '@config/breakpoints';
import { useMediaQuery } from '@custom-hooks/use-media-query/use-media-query';
import { IconNames } from '@vanguard/Icon/IconNames';
import { ModalBody, ModalFooter, ModalHeader, ModalResponse } from '@vanguard/Modal';
import { Modal } from '@vanguard/Modal/Modal';
import { FontWeights, Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import React, { ReactNode, useEffect, useState } from 'react';

export interface EditModalFullscreenOnMobileOnlyProps {
  title: string;
  titleReplacements?: TextReplacements;
  testId?: string;
  children: ReactNode;
  positiveBtnText?: string;
  negativeBtnText?: string;
  showPositiveBtnIcon?: boolean;
  showFooterTopBorder?: boolean;
  savingInProgress: boolean;
  requestGotError?: boolean;
  close: (response?: ModalResponse<unknown>) => void;
  savable: boolean;
  closeOnSave?: boolean;
  closeOnError?: boolean;
  saveCallback: () => void;
  cancelCallback: () => void;
  width?: string;
}

/**
 * Vanguard's `EditModal`, with the fullscreen decision made from the CURRENT viewport.
 *
 * Vanguard's own `EditModal` passes no `fullscreen` to `Modal`, so `Modal` falls back to
 * `deviceService.isMobile()`. That service reads `document.body.clientWidth` ONCE in its constructor, when the
 * vanguard chunk is first evaluated, and never reads it again — not on resize, not on the next modal. When the
 * width it happens to capture is at or under 767, every `EditModal` in the page session goes fullscreen at any
 * window size. `Modal` then also DISCARDS `width` / `maxWidth` / `minHeight` and applies `.modal-fullscreen`
 * (`width: 100vw; height: 100vh; border-radius: 0`), so the requested panel width is thrown away.
 *
 * Observed on this page at a viewport well above 1024px, which is what makes it a wrong snapshot rather than a
 * genuinely narrow window: vanguard's own `.modal_fb .body_W9 > div` inset was still applied, and that rule is
 * switched off below 1024px.
 *
 * `useMediaQuery` re-evaluates on resize, so the dialog is a dialog on desktop and fullscreen on a real phone.
 * Everything else — the save/cancel orchestration, the close-on-save handling, the header, body and footer
 * layout, the body padding — is Vanguard's `EditModal` behaviour reproduced unchanged, so a modal swapped onto
 * this component looks and behaves exactly like the ones still on Vanguard's.
 *
 * Delete this component once Vanguard's `DeviceService` reads the width per call (and `EditModal` accepts
 * `fullscreen`); the swap back is an import change per call site.
 */
export const EditModalFullscreenOnMobileOnly = (props: EditModalFullscreenOnMobileOnlyProps) => {
  const {
    title,
    titleReplacements,
    testId,
    children,
    positiveBtnText = 'Save',
    negativeBtnText = 'Cancel',
    showPositiveBtnIcon,
    showFooterTopBorder,
    savingInProgress,
    requestGotError = false,
    close,
    savable,
    closeOnSave = true,
    closeOnError = false,
    saveCallback,
    cancelCallback,
    width = '672px',
  } = props;

  const isMobileViewport = useMediaQuery(`(max-width:${breakpoints.mobile}px)`);
  const [wasSaveClicked, setWasSaveClicked] = useState<boolean>(false);

  // Close once the save the user started has finished. A failed save closes only when the caller opted into it
  // with `closeOnError`, so by default a rejected request leaves the form open with what was typed in it.
  useEffect(() => {
    if (!wasSaveClicked || !closeOnSave || savingInProgress) return;
    setWasSaveClicked(false);
    if (requestGotError && !closeOnError) return;
    close({ isOk: true, data: { requestGotError } });
  }, [close, closeOnError, closeOnSave, wasSaveClicked, requestGotError, savingInProgress]);

  const startSaving = () => {
    setWasSaveClicked(true);
    saveCallback();
  };

  const cancel = () => {
    cancelCallback();
    close({ isOk: false });
  };

  return (
    // `ModalHeader.closeFn` is deprecated in favour of `Modal.onClose`, but `Modal.onClose` also switches on
    // Esc-to-close and overlay-click-to-close, which would discard a half-typed form. Vanguard's `EditModal`
    // uses `closeFn` for the same reason, and this component must not change that behaviour.
    <Modal fullscreen={isMobileViewport} width={width} className={styles.modal} testId={testId}>
      <ModalHeader closeFn={cancel}>
        <Text
          replacements={titleReplacements}
          fontWeight={FontWeights.bold}
          type={TextTypes.heading4}
          className={styles.headerText}
        >
          {title}
        </Text>
      </ModalHeader>

      <ModalBody className={styles.body}>{children}</ModalBody>

      <ModalFooter
        showTopBorder={showFooterTopBorder}
        buttonsPosition={'between'}
        positive={{
          cta: startSaving,
          text: positiveBtnText,
          icon: showPositiveBtnIcon ? IconNames.save : undefined,
          isLoading: savingInProgress,
          disabled: !savable,
        }}
        negative={{ cta: cancel, text: negativeBtnText }}
      />
    </Modal>
  );
};
