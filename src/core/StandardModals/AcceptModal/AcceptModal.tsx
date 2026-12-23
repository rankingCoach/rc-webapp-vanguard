import './AcceptModal.scss';

import styles from './AcceptModal.module.scss';
import { Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

import { ComponentContainer } from '../../ComponentContainer/ComponentContainer';
import { Modal } from '../../Modal/Modal';
import { ModalBody } from '../../Modal/ModalBody/ModalBody';
import { ModalFooter } from '../../Modal/ModalFooter/ModalFooter';
import { ModalHeader } from '../../Modal/Modalheader/ModalHeader';
import { StandardModalProps } from '../../Modal/ModalRoot/ModalRoot';
import { useStandardModalCard } from '../standard-modal-card';

type Props = {
  replacements?: TextReplacements;
} & StandardModalProps<null>;

export const AcceptModal = (props: Props) => {
  const {
    close,
    message,
    title,
    positiveCtaText,
    headerType,
    positiveIconLeft,
    replacements,
    hideHeaderCloseBtn = false,
  } = props;
  const card = useStandardModalCard();

  return (
    <ComponentContainer data-slot="accept-modal" className={'AcceptModal-container'}>
      <Modal className="accept-modal" width={'672px'} {...card}>
        <ModalHeader
          hideHeaderCloseBtn={hideHeaderCloseBtn}
          type={headerType}
          closeFn={close}
          title={title}
          replacements={replacements}
        />
        <ModalBody>
          <div className={styles.message}>
            {typeof message === 'string' ? (
              <Text
                type={TextTypes.textHelp}
                textAlign={'left'}
                color={'var(--vanguard-standard-modal-message-ink, var(--vgk-role-fg))'}
                replacements={replacements}
              >
                {message}
              </Text>
            ) : (
              message
            )}
          </div>
        </ModalBody>
        <ModalFooter
          buttonsPosition={'center'}
          positive={{
            cta: () => {
              close({
                isOk: true,
              });
            },
            text: positiveCtaText === '' ? 'Yes' : (positiveCtaText ?? 'Yes'),
            icon: positiveIconLeft ?? undefined,
          }}
        />
      </Modal>
    </ComponentContainer>
  );
};
