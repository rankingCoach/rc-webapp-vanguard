import { classNames } from '@helpers/classNames';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon';
import { Modal } from '@vanguard/Modal/Modal';
import { ModalBody } from '@vanguard/Modal/ModalBody/ModalBody';
import { ModalFooter } from '@vanguard/Modal/ModalFooter/ModalFooter';
import { ModalHeader } from '@vanguard/Modal/Modalheader/ModalHeader';
import { Select, type SelectOptionProp } from '@vanguard/Select/Select';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { type ReactNode, useState } from 'react';

import styles from './ReputationReviewBoosterSendInvitationModal.module.scss';

interface InvitationAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
}

export interface ReputationReviewBoosterSendInvitationModalProps {
  title: string;
  messageLabel: string;
  previewLabel: string;
  form: ReactNode;
  /** Rendered email preview. The host owns constructing and sanitizing the email content. */
  preview: ReactNode;
  previewLoading?: boolean;
  tone?: {
    label: string;
    options: SelectOptionProp<string>[];
    value: string;
    onValueChange: (value: string) => void;
  };
  send: InvitationAction;
  saveDefault?: InvitationAction;
  cancelLabel?: string;
  cancelDisabled?: boolean;
  onClose: () => void;
}

const footerAction = ({ label, onClick, disabled, loading }: InvitationAction) => ({
  text: label,
  cta: onClick,
  disabled: disabled || loading,
  isLoading: loading,
});

export const ReputationReviewBoosterSendInvitationModal = ({
  title, messageLabel, previewLabel, form, preview, previewLoading, tone, send,
  saveDefault, cancelLabel, cancelDisabled, onClose,
}: ReputationReviewBoosterSendInvitationModalProps) => {
  const designLanguage = useHasDesignLanguageAttribute();
  const [phoneView, setPhoneView] = useState<'message' | 'preview'>('message');
  const toneSelector = tone && (
    <div className={designLanguage ? styles.toneSelect : undefined} key={tone.value}>
      <Select
        testId="send-invitation-tone"
        className={designLanguage ? undefined : styles.toneSelector}
        label={tone.label}
        labelType="hidden"
        options={tone.options}
        value={tone.value}
        translateOptions={false}
        onValueChange={(value) => {
          if (typeof value === 'string') tone.onValueChange(value);
        }}
      />
    </div>
  );
  const header = (
    <ModalHeader closeFn={onClose} hideCloseButtonOnMobile={!designLanguage}>
      <Text fontWeight={FontWeights.bold} type={TextTypes.textIntro} translate={false}>{escapeHtmlText(title)}</Text>
    </ModalHeader>
  );

  if (!designLanguage) {
    return (
      <Modal width="1000px" modalPosition="center" fullscreen={false}>
        {header}
        {tone && (
          <ModalBody>
            <div className={styles.toneSelectorContainer}>
              <Text fontWeight={FontWeights.medium} type={TextTypes.text} translate={false}>{escapeHtmlText(tone.label)}</Text>
              {toneSelector}
            </div>
          </ModalBody>
        )}
        <div className={styles.messageContainer}>
          {form}
          <div className={styles.message} aria-busy={previewLoading || undefined}>
            {previewLoading ? <Skeleton type={SkeletonTypes.fill} /> : preview}
          </div>
        </div>
        <ModalFooter
          buttonsPosition={cancelLabel ? 'between' : 'center'}
          padding="0px 32px 16px 32px"
          positive={footerAction(send)}
          negative={cancelLabel ? { text: cancelLabel, cta: onClose } : undefined}
          neutral={saveDefault ? { ...footerAction(saveDefault), type: ButtonTypes.muted } : undefined}
        />
      </Modal>
    );
  }

  return (
    <Modal width="1000px" modalPosition="center" testId="send-invitation-modal">
      {header}
      <ModalBody>
        <div className={styles.designLanguageBody}>
          <div className={styles.segment}>
            {(['message', 'preview'] as const).map((view) => (
              <button
                key={view}
                type="button"
                data-testid={`send-invitation-view-${view}`}
                aria-pressed={phoneView === view}
                className={classNames(styles.option, phoneView === view && styles.selected)}
                onClick={() => setPhoneView(view)}
              >
                <Text translate={false}>{escapeHtmlText(view === 'message' ? messageLabel : previewLabel)}</Text>
              </button>
            ))}
          </div>
          {tone && (
            <div className={classNames(styles.toneRow, phoneView === 'preview' && styles.phoneHidden)}>
              <Text className={styles.toneLabel} translate={false}>{escapeHtmlText(tone.label)}</Text>
              {toneSelector}
            </div>
          )}
          <div className={styles.columns}>
            <div className={classNames(phoneView === 'preview' && styles.phoneHidden)}>{form}</div>
            <div
              data-testid="send-invitation-preview"
              className={classNames(styles.tile, phoneView === 'message' && styles.phoneHidden)}
            >
              <Text className={styles.overline} translate={false}>{escapeHtmlText(previewLabel)}</Text>
              <div className={classNames(styles.email, previewLoading && styles.loading)} aria-busy={previewLoading || undefined}>
                {previewLoading ? (
                  <>
                    <Skeleton type={SkeletonTypes.rectangle} width="100%" height={96} />
                    {['40%', '90%', '80%', '60%'].map((width) => (
                      <Skeleton key={width} type={SkeletonTypes.rectangle} width={width} height={12} />
                    ))}
                  </>
                ) : preview}
              </div>
            </div>
          </div>
        </div>
      </ModalBody>
      <div className={styles.actions}>
        {cancelLabel && (
          <div className={styles.start}>
            <Button
              testId="send-invitation-cancel"
              type={ButtonTypes.muted}
              size={ButtonSizes.large}
              onClick={onClose}
              disabled={cancelDisabled}
              translate={false}
            >
              {cancelLabel}
            </Button>
          </div>
        )}
        <div className={styles.end}>
          {saveDefault && (
            <Button
              testId="send-invitation-send-default"
              type={ButtonTypes.muted}
              size={ButtonSizes.large}
              onClick={saveDefault.onClick}
              disabled={saveDefault.disabled}
              isLoading={saveDefault.loading}
              translate={false}
            >
              {saveDefault.label}
            </Button>
          )}
          <Button
            testId="send-invitation-send"
            type={ButtonTypes.primary}
            size={ButtonSizes.large}
            iconLeft={IconNames.send}
            onClick={send.onClick}
            disabled={send.disabled}
            isLoading={send.loading}
            translate={false}
          >
            {send.label}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
