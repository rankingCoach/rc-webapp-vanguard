import { classNames } from '@helpers/classNames';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { TEXT_INK, TEXT_INK_LIGHT } from '@helpers/text-ink';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon';
import { Modal } from '@vanguard/Modal/Modal';
import { ModalBody } from '@vanguard/Modal/ModalBody/ModalBody';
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

export const ReputationReviewBoosterSendInvitationModal = ({
  title, messageLabel, previewLabel, form, preview, previewLoading, tone, send,
  saveDefault, cancelLabel, cancelDisabled, onClose,
}: ReputationReviewBoosterSendInvitationModalProps) => {
  const [phoneView, setPhoneView] = useState<'message' | 'preview'>('message');
  const toneSelector = tone && (
    <div className={styles.toneSelect} key={tone.value}>
      <Select
        testId="send-invitation-tone"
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
    <ModalHeader closeFn={onClose} hideCloseButtonOnMobile={false}>
      <Text fontWeight={FontWeights.bold} type={TextTypes.textIntro} translate={false}>{escapeHtmlText(title)}</Text>
    </ModalHeader>
  );

  return (
    <Modal width="1000px" modalPosition="center" modalContentClassName={styles.content} testId="send-invitation-modal">
      {header}
      <ModalBody>
        <div className={styles.body}>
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
                <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color="inherit" translate={false}>{escapeHtmlText(view === 'message' ? messageLabel : previewLabel)}</Text>
              </button>
            ))}
          </div>
          {tone && (
            <div className={classNames(styles.toneRow, phoneView === 'preview' && styles.phoneHidden)}>
              <Text type={TextTypes.textHelp} fontWeight={FontWeights.bold} color={TEXT_INK} translate={false}>{escapeHtmlText(tone.label)}</Text>
              {toneSelector}
            </div>
          )}
          <div className={styles.columns}>
            <div className={classNames(phoneView === 'preview' && styles.phoneHidden)}>{form}</div>
            <div
              data-testid="send-invitation-preview"
              className={classNames(styles.tile, phoneView === 'message' && styles.phoneHidden)}
            >
              <div className={styles.overline}>
                <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color={TEXT_INK_LIGHT} uppercase translate={false}>
                  {escapeHtmlText(previewLabel)}
                </Text>
              </div>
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
