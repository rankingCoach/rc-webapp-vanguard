import { TEXT_INK_LIGHT } from '@helpers/text-ink';
import React from 'react';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { Modal } from '@vanguard/Modal/Modal';
import { ModalBody } from '@vanguard/Modal/ModalBody/ModalBody';
import { ModalHeader } from '@vanguard/Modal/Modalheader/ModalHeader';
import { breakpoints } from '@config/breakpoints';
import { useWindowResize } from '@custom-hooks/use-window.resize';
import { BusinessLogoSquareEditor, BusinessLogoSquareEditorProps } from './BusinessLogoSquareEditor';
import styles from './BusinessLogoSquareEditorModal.module.scss';

export interface BusinessLogoSquareEditorModalProps extends Omit<BusinessLogoSquareEditorProps, 'onCancel'> {
  /** Closes the dialog. Cancel inside the editor, Esc and the modal's own ✕ all land here. */
  close: () => void;
}

/**
 * THE business-logo editor dialog — every entry point opens this one component, so the editor looks and
 * behaves identically whether it was reached from the Media Library, from the business page's logo menu,
 * or from the logo generator's result. Fixed compact width above tablet, fullscreen below it (the same
 * two-state split the logo generator uses, at the same breakpoint the editor's own columns stack at).
 *
 * `closeOnOutsideClick={false}`: a stray click on the overlay must not throw away a crop the customer
 * built. ✕, Esc and Cancel stay as the deliberate ways out — the same decision the logo generator makes.
 */
export const BusinessLogoSquareEditorModal = (props: BusinessLogoSquareEditorModalProps) => {
  const { close, ...editorProps } = props;
  const isFullscreen = useWindowResize() < breakpoints.tablet;

  return (
    <Modal width={'880px'} fullscreen={isFullscreen} onClose={close} closeOnOutsideClick={false}>
      <ModalHeader>
        <Text type={TextTypes.textCaption} fontWeight={FontWeights.medium} color={TEXT_INK_LIGHT}>
          {editorProps.hasExistingBusinessLogo ? 'Replace business logo' : 'Use as business logo'}
        </Text>
      </ModalHeader>
      <ModalBody className={styles.modalBody}>
        <BusinessLogoSquareEditor {...editorProps} onCancel={close} />
      </ModalBody>
    </Modal>
  );
};
