import styles from './ReviewCardReply.module.scss';
import { getReplyState } from '@common/ReviewCard/use-get-reply-state';
import { useGetRight } from '@custom-hooks/use-account-rights';
import { useFormatDateBasedOnLocale } from '@custom-hooks/use-format-date-based-on-locale';
import { alignItemsCenter, alignItemsStart, dFlex, flexGrow1, gap2, pl5 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button';
import { Icon, IconNames } from '@vanguard/Icon';
import { Render } from '@vanguard/Render';
import { StatusBadge } from '@vanguard/StatusBadge';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import {
  useIsFeatureEnabled,
  useIsVanguardEnvironmentProvided,
} from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import React, { Fragment, useMemo } from 'react';
import type { ReviewCardReplyItem } from '../ReviewCard.types';
import { ReviewCardReplyHeaderActions } from './ReviewCardReplyHeaderActions/ReviewCardReplyHeaderActions';
import { ReviewReplyActionButton } from './ReviewReplyActionButton/ReviewReplyActionButton';

export type ReviewCardReplyProps = {
  reply: ReviewCardReplyItem;
  onEditButtonCallback?: () => void;
  onDeleteButtonCallback?: () => void;
  isEmailRender?: boolean;
  actionsWrapper?: React.ComponentType<React.PropsWithChildren>;
  /**
   * The ADO chat presentation (`ReviewCard` theme `"compact"`, owner 2026-10-26): a small icon instead of the large
   * status circle, "Your reply" instead of the business's own name on a human reply, and Edit/Delete as small
   * icon buttons on the header row instead of labelled buttons below the text.
   */
  compact?: boolean;
};

export const ReviewCardReply = (props: ReviewCardReplyProps) => {
  const {
    reply,
    onEditButtonCallback,
    onDeleteButtonCallback,
    isEmailRender = false,
    actionsWrapper: ActionsWrapper = Fragment,
    compact = false,
  } = props;
  const isEnvironmentProvided = useIsVanguardEnvironmentProvided();
  const replyFeatureEnabled = useIsFeatureEnabled('REPUTATION.REVIEWS.REPLY');
  const { isAIGenerated, text, canDelete, canEdit } = reply;
  const replyState = getReplyState(reply);
  const formatDateBasedOnLocale = useFormatDateBasedOnLocale();
  const canManageReputation = useGetRight('manageReputation');
  const hasDesignLanguage = useHasDesignLanguageAttribute();

  const parsedDate: string | undefined = useMemo(() => {
    if (!reply) return '';
    const date = reply.changeHistory?.modifiedTime ?? reply.changeHistory?.createdTime ?? '';

    if (!date) {
      return undefined;
    }

    try {
      const parsedDate = new Date(date.replace(/-/g, '/')); // Safari doesn't support dashes in dates
      return formatDateBasedOnLocale(parsedDate);
    } catch (error) {
      console.error('Error parsing date: ', error, date);
      return undefined;
    }
  }, [reply, formatDateBasedOnLocale]);

  const showActions = !isEmailRender && (!isEnvironmentProvided || (replyFeatureEnabled && canManageReputation));
  const canEditReply = showActions && !!canEdit && !!onEditButtonCallback;
  const canDeleteReply = showActions && !!canDelete && !!onDeleteButtonCallback;

  if (compact) {
    // The owner's own reply is never introduced by their business name again — the chat already knows whose card
    // this is; an AI reply keeps naming itself ("Assistant's reply" / "Suggested reply").
    const compactLabel = isAIGenerated ? replyState.text : 'Your reply';
    return (
      <div className={styles.reply}>
        <div className={classNames(styles.replyAuthor, styles.replyAuthorCompact)}>
          <Icon color={replyState.color === '--n000' ? '--fn-fg-lightest' : replyState.color} forceSize={14}>
            {replyState.iconName}
          </Icon>
          <Text type={TextTypes.textCaption} fontWeight={FontWeights.medium}>
            {compactLabel}
          </Text>
          <Render if={!!replyState.pillVariant}>
            <StatusBadge status="ai" text={replyState.pillText ?? ''} iconVariant={'reverse'} variant="small" />
          </Render>
          <Render if={replyState.hasDate && !!parsedDate}>
            <Text type={TextTypes.textCaption} color={'var(--fn-fg-lightest)'} translate={false}>
              {parsedDate}
            </Text>
          </Render>
          {!isEmailRender && (
            <ActionsWrapper>
              <div className={styles.compactActions}>
                <Render if={canEditReply}>
                  <ReviewReplyActionButton
                    icon={IconNames.edit}
                    label={'Edit reply'}
                    onClick={onEditButtonCallback}
                    testId={'review-card-reply-edit-button'}
                  />
                </Render>
                <Render if={canDeleteReply}>
                  <ReviewReplyActionButton icon={IconNames.trash} label={'Delete'} onClick={onDeleteButtonCallback} />
                </Render>
              </div>
            </ActionsWrapper>
          )}
        </div>

        <div className={classNames(styles.replyMessage, styles.replyMessageCompact)}>
          <Text className={classNames(alignItemsStart, dFlex, flexGrow1)} translate={false}>
            {text}
          </Text>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.reply}>
      <div className={styles.replyAuthor}>
        <Icon hasCircle={true} fillColor={replyState.fillColor} color={replyState.color} circleSize={32}>
          {replyState.iconName}
        </Icon>

        <Text fontWeight={FontWeights.bold}>{replyState.text}</Text>
        <Render if={!!replyState.pillVariant}>
          <StatusBadge status="ai" text={replyState.pillText ?? ''} iconVariant={'reverse'} />
        </Render>
        <Render if={replyState.hasDate && !!parsedDate}>
          <Text type={TextTypes.textHelp} className={styles.ReputationReviewsDate} translate={false}>
            {parsedDate}
          </Text>
        </Render>
        {showActions && hasDesignLanguage && (
          <ReviewCardReplyHeaderActions
            canEditReply={canEditReply}
            canDeleteReply={canDeleteReply}
            onEdit={onEditButtonCallback}
            onDelete={onDeleteButtonCallback}
            actionsWrapper={ActionsWrapper}
          />
        )}
      </div>

      <div className={styles.replyMessage}>
        <Text className={classNames(alignItemsStart, dFlex, flexGrow1)} translate={false}>
          {text}
        </Text>
      </div>
      {!isEmailRender && !hasDesignLanguage && (
        <ActionsWrapper>
          <div className={classNames(dFlex, alignItemsCenter, gap2, pl5)}>
            <Render if={canEditReply}>
              <Button
                type={ButtonTypes.default}
                iconLeft={IconNames.edit}
                iconColor={'--fn-fg-lightest'}
                color={'--fn-fg-lightest'}
                hoverColor={'--fn-fg-lightest'}
                size={ButtonSizes.medium}
                onClick={onEditButtonCallback}
                testId={'review-card-reply-edit-button'}
              >
                Edit reply
              </Button>
            </Render>
            <Render if={canDeleteReply}>
              <Button
                type={ButtonTypes.default}
                iconLeft={IconNames.trash}
                iconColor={'--fn-fg-lightest'}
                color={'--fn-fg-lightest'}
                hoverColor={'--fn-fg-lightest'}
                size={ButtonSizes.medium}
                onClick={onDeleteButtonCallback}
              >
                Delete
              </Button>
            </Render>
          </div>
        </ActionsWrapper>
      )}
    </div>
  );
};
