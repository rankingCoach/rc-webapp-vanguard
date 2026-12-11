import { alignItemsCenter, dFlex, dFlexColumn, gap3, pb2, pl2, pr2, w100 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { Form } from '@vanguard/Form/Form';
import { Input } from '@vanguard/Input/Input';
import { Modal } from '@vanguard/Modal/Modal';
import { ModalBody } from '@vanguard/Modal/ModalBody/ModalBody';
import { ModalFooter } from '@vanguard/Modal/ModalFooter/ModalFooter';
import { ModalHeader } from '@vanguard/Modal/Modalheader/ModalHeader';
import { StandardModalProps } from '@vanguard/Modal/ModalRoot/ModalRoot';
import { ModalService } from '@vanguard/Modal/ModalService';
import { Text } from '@vanguard/Text/Text';
import React, { useState } from 'react';

import styles from './ShortenUrlModal.module.scss';
import { useShortenUrlFormConfig } from './ShortenUrlModal.formConfig';
import { UrlShortenedModal } from './UrlShortenedModal/UrlShortenedModal';

export type ShortenUrlModalProps = StandardModalProps<null> & {
  /** Shortens the link (the host's API call); resolves the short URL, or nothing when it failed. Absent: no-op. */
  onShorten?: (longUrl: string) => Promise<string | undefined>;
};
export const ShortenUrlModal = (props: ShortenUrlModalProps) => {
  const { onShorten } = props;
  const form = useShortenUrlFormConfig();
  const { formConfig } = form;
  const longUrl = form.values.longUrl;
  const [valid, setValid] = useState(false);
  const [saving, setSaving] = useState(false);
  const designLanguage = useHasDesignLanguageAttribute();
  const closeFn = () => {
    close && close({ isOk: false });
    form.resetForm();
  };
  const {
    close,
    title = 'Shorten URL',
    message = 'Shortening links has several benefits: it improves readability, reduces character count, offers better search engine ranking, and allows you to track links to see which ones perform best.',
    ctaPosition = 'between',
    ctaPositive = {
      text: 'Shorten URL',
      cta: async () => {
        setSaving(true);
        if (!onShorten) {
          setSaving(false);
          return;
        }
        try {
          const shortenedUrl = await onShorten(longUrl);
          if (shortenedUrl) {
            close({ isOk: true });
            const modalId = ModalService.open(
              <UrlShortenedModal
                shortUrl={shortenedUrl}
                longUrl={longUrl}
                close={() => {
                  ModalService.closeEv(modalId);
                  closeFn();
                }}
              />,
            );
          }
        } catch (err) {
          console.error(err);
        } finally {
          setSaving(false);
        }
      },
      disabled: !valid,
      isLoading: saving,
    },
    ctaNegative = {
      text: 'Cancel',
      cta: () => {
        closeFn();
      },
    },
  } = props;

  // Design language (SWP-51 note 12): the form dialog of SWP-26, 480 px: the sentence at the left, the field across the
  // dialog, the actions at the right
  if (designLanguage) {
    return (
      <Modal modalPosition={'center'} fullscreen={false} width={'480px'}>
        <ModalHeader title={title} closeFn={closeFn} />
        <ModalBody>
          <div className={styles.body} data-testid={'shorten-url'}>
            <span className={styles.sentence}>
              <Text>{message}</Text>
            </span>
            <Form
              config={formConfig}
              onChange={(status) => setValid(status.isValid && status.hasChanges)}
              className={w100}
            >
              <Input
                formconfig={formConfig.longUrl}
                type={'text'}
                placeholder={'Enter your link here'}
                testId={'shorten-url-input'}
              />
            </Form>
          </div>
        </ModalBody>
        <ModalFooter positive={ctaPositive} negative={ctaNegative} />
      </Modal>
    );
  }

  return (
    <Modal modalPosition={'center'} fullscreen={false} width={'672px'}>
      <ModalHeader title={title} closeFn={closeFn} />
      <ModalBody className={classNames(dFlex, dFlexColumn, gap3, alignItemsCenter)}>
        <Text textAlign={'center'}>{message}</Text>
        <Form
          config={formConfig}
          onChange={(status) => setValid(status.isValid && status.hasChanges)}
          className={classNames(pl2, pr2, w100, pb2)}
        >
          <Input formconfig={formConfig.longUrl} type={'text'} placeholder={'Enter your link here'} />
        </Form>
      </ModalBody>
      <ModalFooter showTopBorder={true} buttonsPosition={ctaPosition} positive={ctaPositive} negative={ctaNegative} />
    </Modal>
  );
};
