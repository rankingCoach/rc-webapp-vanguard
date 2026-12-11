import { alignItemsCenter, dFlexColumn, pb4 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { deviceService } from '@services/device.service';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Modal, ModalProps } from '@vanguard/Modal/Modal';
import { ModalBody } from '@vanguard/Modal/ModalBody/ModalBody';
import { ModalFooter } from '@vanguard/Modal/ModalFooter/ModalFooter';
import { ModalHeader } from '@vanguard/Modal/Modalheader/ModalHeader';
import { StandardModalProps } from '@vanguard/Modal/ModalRoot/ModalRoot';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

import { standardModalMaxWidth } from '../standard-modal-card';

type Props = StandardModalProps<null> & ModalProps;

export const SuccessModal = (props: Props) => {
  const { title, message, ctaPositive } = props;
  const designLanguage = useHasDesignLanguageAttribute();
  const card = designLanguage && (props.fullscreen ?? deviceService.isMobile());

  return (
    <ComponentContainer data-slot="success-modal">
      <Modal
        {...props}
        className="success-modal"
        width={card ? standardModalMaxWidth : '640px'}
        maxWidth={card ? standardModalMaxWidth : props.maxWidth}
        fullscreen={card ? false : props.fullscreen}
        minHeight={card ? undefined : props.minHeight}
        modalPosition={card ? 'center' : props.modalPosition}
      >
        <ModalHeader type={'success'}>
          <Text type={TextTypes.heading4} fontWeight={FontWeights.bold}>
            {title}
          </Text>
        </ModalHeader>

        <ModalBody>
          {typeof message === 'string' ? (
            <div className={classNames(dFlexColumn, alignItemsCenter, pb4)}>
              <Text type={TextTypes.textIntro} textAlign={'center'} fontWeight={FontWeights.medium}>
                {message}
              </Text>
            </div>
          ) : (
            message
          )}
        </ModalBody>
        {ctaPositive && <ModalFooter positive={ctaPositive} buttonsPosition={'center'} />}
      </Modal>
    </ComponentContainer>
  );
};
