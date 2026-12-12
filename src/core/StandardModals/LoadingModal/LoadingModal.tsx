import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import { mb2, mb5 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { AIOrb, AIOrbSize, AIOrbStatus } from '@vanguard/AIOrb/AIOrb';
import { ModalHeader } from '@vanguard/Modal/Modalheader/ModalHeader';
import { Render } from '@vanguard/Render/Render';
import React from 'react';

import { Modal, ModalProps } from '../../Modal/Modal';
import { ModalBody } from '../../Modal/ModalBody/ModalBody';
import { StandardModalProps } from '../../Modal/ModalRoot/ModalRoot';
import { Text, TextTypes } from '../../Text/Text';
import styles from './LoadingModal.module.scss';

type Props = StandardModalProps<null> & ModalProps & {
  headerTitle?: string;
  loadingAnimation?: 'default' | 'rocket' | 'ai';
};

export const LoadingModal = (props: Props) => {
  const { title, message = 'Loading...', loadingAnimation = 'default', headerTitle } = props;
  const designLanguage = useHasDesignLanguageAttribute();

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
      maxWidth={props.maxWidth ?? (designLanguage ? 'var(--vgk-loading-modal-max-width, 100vw)' : undefined)}
    >
      {headerTitle && <ModalHeader title={headerTitle} />}

      <ModalBody
        className={styles.modal}
        padding={designLanguage ? 'var(--vgk-loading-modal-body-padding, 32px)' : undefined}
      >
        <div className={classNames(styles.imgContainer, loadingAnimation !== 'ai' ? styles.ring : '')}>
          <Render if={loadingAnimation !== 'ai'}>
            <img
              className={classNames(styles.loadingImg, mb5, loadingAnimation === 'rocket' && styles.rocket)}
              src={SvgIcon || undefined}
              alt="loading..."
            />
          </Render>
          <Render if={loadingAnimation === 'ai'}>
            <AIOrb size={AIOrbSize.Large} state={AIOrbStatus.Thinking} />
          </Render>
        </div>

        <Text
          className={classNames(mb2, styles.title)}
          type={TextTypes.textIntro}
          style={{
            color: 'var(--loading-modal-title-color, var(--fn-fg-cta, var(--dl-fg)))',
            fontWeight: 'var(--loading-modal-title-weight, normal)',
            display: 'var(--loading-modal-title-display, block)',
          }}
        >
          {title}
        </Text>
        <Text className={styles.message} type={TextTypes.text}>{message ? message : 'Loading...'}</Text>
      </ModalBody>
    </Modal>
  );
};
