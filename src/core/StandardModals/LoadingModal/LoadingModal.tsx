import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import { classNames } from '@helpers/classNames';
import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
import { AIOrb, AIOrbSize, AIOrbStatus } from '@vanguard/AIOrb/AIOrb';
import { ModalHeader } from '@vanguard/Modal/Modalheader/ModalHeader';
import { Render } from '@vanguard/Render/Render';
import React from 'react';

import { Modal, ModalProps } from '../../Modal/Modal';
import { ModalBody } from '../../Modal/ModalBody/ModalBody';
import { StandardModalProps } from '../../Modal/ModalRoot/ModalRoot';
import { FontWeights, Text, TextTypes } from '../../Text/Text';
import styles from './LoadingModal.module.scss';

type Props = StandardModalProps<null> & ModalProps & {
  headerTitle?: string;
  loadingAnimation?: 'default' | 'rocket' | 'ai';
};

export const LoadingModal = (props: Props) => {
  const { title, message = 'Loading...', loadingAnimation = 'default', headerTitle } = props;
  // the ring dialog is the default look's only; every other look keeps the animated picture
  const defaultLook = useIsDefaultVanguardLook();

  let svgIconSrc = '';
  if (loadingAnimation === 'default') {
    svgIconSrc = 'gifs/loading.gif';
  } else if (loadingAnimation === 'rocket') {
    svgIconSrc = 'gifs/rocket.gif';
  }

  const { SvgIcon } = useDynamicImport(svgIconSrc);
  return (
    <Modal
      width={'672px'}
      {...props}
      maxWidth={props.maxWidth ?? (defaultLook ? 'var(--vgk-loading-modal-max-width, 100vw)' : undefined)}
    >
      {headerTitle && <ModalHeader title={headerTitle} />}

      <ModalBody
        className={styles.modal}
        padding={defaultLook ? 'var(--vgk-loading-modal-body-padding, 32px)' : 'var(--loading-modal-padding)'}
      >
        <div className={classNames(styles.imgContainer, loadingAnimation !== 'ai' ? styles.ring : '')}>
          <Render if={loadingAnimation !== 'ai'}>
            <img
              className={classNames(styles.loadingImg, loadingAnimation === 'rocket' && styles.rocket)}
              src={SvgIcon || undefined}
              alt="loading..."
            />
          </Render>
          <Render if={loadingAnimation === 'ai'}>
            <AIOrb size={AIOrbSize.Large} state={AIOrbStatus.Thinking} />
          </Render>
        </div>

        <Text
          className={styles.title}
          type={TextTypes.textIntro}
          fontWeight={defaultLook ? FontWeights.bold : undefined}
          color={defaultLook ? 'var(--vanguard-loading-modal-title-ink, var(--vgk-role-fg))' : 'var(--fn-fg-cta, var(--vgk-role-fg))'}
          // An empty title takes its display from the styles.
          display={title ? 'block' : undefined}
        >
          {title}
        </Text>
        <Text
          className={styles.message}
          type={TextTypes.text}
          color={defaultLook ? 'var(--vanguard-loading-modal-message-ink, var(--vgk-role-fg-muted))' : undefined}
        >
          {message ? message : 'Loading...'}
        </Text>
      </ModalBody>
    </Modal>
  );
};
