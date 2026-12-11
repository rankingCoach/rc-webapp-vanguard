import { alignItemsCenter, dFlex, dFlexColumn, gap0_5, gap3, justifyContentCenter, mb2 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { copyToClipboard } from '@helpers/copy-to-clipboard';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Link } from '@vanguard/Link/Link';
import { Modal } from '@vanguard/Modal/Modal';
import { ModalBody } from '@vanguard/Modal/ModalBody/ModalBody';
import { ModalFooter } from '@vanguard/Modal/ModalFooter/ModalFooter';
import { ModalHeader } from '@vanguard/Modal/Modalheader/ModalHeader';
import { StandardModalProps } from '@vanguard/Modal/ModalRoot/ModalRoot';
import { snackbarService } from '@vanguard/SnackbarRoot/SnackBarService';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

import styles from './UrlShortenedModal.module.scss';

export type UrlShortenedModalProps = StandardModalProps<null> & {
  shortUrl: string;
  longUrl: string;
};
export const UrlShortenedModal = (props: UrlShortenedModalProps) => {
  const { shortUrl, longUrl } = props;

  const copyUrlToClipboard = () => {
    copyToClipboard(shortUrl)
      .then(() =>
        snackbarService.open({
          type: 'success',
          title: 'Copy URL',
          message: 'URL copy success',
        }),
      )
      .catch((err) =>
        snackbarService.open({
          type: 'danger',
          title: 'Copy URL',
          message: `URL copy error${err}`,
        }),
      );
  };

  const {
    close,
    title = 'URL Shortener',
    message = 'Your URL has been successfully shortened! Copy and use it on your posts.',
    ctaPosition = 'center',
    ctaPositive = {
      text: 'Copy URL',
      cta: () => {
        copyUrlToClipboard();
        close({ isOk: true });
      },
      icon: IconNames.duplicate,
    },
  } = props;

  return (
    <Modal modalPosition={'center'} fullscreen={false} width={'672px'}>
      <ModalHeader title={title} closeFn={close} />
      <ModalBody className={classNames(dFlex, dFlexColumn, gap3, alignItemsCenter, mb2)}>
        <Text textAlign={'center'}>{message}</Text>
        <div className={classNames(dFlexColumn, alignItemsCenter)}>
          <div onClick={copyUrlToClipboard}>
            <Text textAlign={'center'} fontWeight={FontWeights.bold} className={styles.shortUrl}>
              {shortUrl}
            </Text>
          </div>
          <div className={classNames(dFlex, alignItemsCenter, gap0_5, justifyContentCenter)}>
            <Text textAlign={'center'} type={TextTypes.textHelp}>
              {'Long URL'}
            </Text>
            <Text translate={false}>{':'}</Text>
          </div>

          <Link href={longUrl} target={'_blank'} type={TextTypes.textHelp} textAlign={'center'} wordBreak={'break-all'}>
            {longUrl}
          </Link>
        </div>
      </ModalBody>
      <ModalFooter showTopBorder={true} buttonsPosition={ctaPosition} positive={ctaPositive} />
    </Modal>
  );
};
