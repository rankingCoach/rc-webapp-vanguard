import styles from './ReviewCard.module.scss';
import { ReviewCardHeader } from '@common/ReviewCard/ReviewCardHeader/ReviewCardHeader';
import { getReplyState } from '@common/ReviewCard/use-get-reply-state';
import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import { useFormatNumberInLocale } from '@custom-hooks/use-format-number-in-locale';
import { mr1 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { ComponentContainer } from '@vanguard/ComponentContainer';
import { ModalService } from '@vanguard/Modal/ModalService';
import { Render } from '@vanguard/Render';
import { StarRating } from '@vanguard/StarRating';
import { StyledSVG } from '@vanguard/StyledSVG/StyledSVG';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React, { useState } from 'react';
import type { ReviewCardItem, ReviewCardReplyFormContext, ReviewCardReplyItem } from './ReviewCard.types';
import { ReviewCardReply } from './ReviewCardReplies/ReviewCardReply';

/**
 * Props
 */
export type ReviewCardStatus = 'success' | 'neutral' | 'danger';
/**
 * `"compact"` is the ADO chat presentation (plan 111, owner 2026-10-26): the platform icon and reviewer name share a
 * row with the star rating, the "From %directoryName%" line is dropped (the icon carries the platform as a tooltip +
 * accessible label instead), and a reply shows as a muted "Your reply" + date rather than the business name under a
 * large status icon. Used by `SingleReviewConversationWidget` / `InlineReviewsList`; the main Reputation Reviews page
 * keeps `"default"`.
 */
export type ReviewCardThemes = 'default' | 'minimal' | 'no-border' | 'compact';

export interface ReviewCardProps {
  item: ReviewCardItem;
  hideReplies?: boolean;
  theme?: ReviewCardThemes;
  shortenTextTo?: number;
  autoOpenProposedText?: boolean;
  /**
   * A model-drafted reply to pre-fill the review's reply box (edit-and-publish). When set it overrides any
   * stored AI suggestion; pair with `autoOpenProposedText` to open the box. Used by `SingleReview`.
   */
  proposedReply?: string;
  /** Whether the host offers a new-reply affordance, including its locked upgrade entry. */
  canReply: boolean;
  isEmailRender?: boolean;
  actionsWrapper?: React.ComponentType<React.PropsWithChildren>;
  onEditReply?: (index: number) => void;
  onDeleteReply?: (index: number) => void;
  renderReplyForm?: (context: ReviewCardReplyFormContext) => React.ReactNode;
  renderDeleteReply?: (reply: ReviewCardReplyItem) => React.ReactElement;
  /** Inside a SurfaceCard (cards layouts): the card provides the surface; no own background, shadow, radius, margin, padding or status line. */
  insideSurfaceCard?: boolean;
}

/**
 * Component
 */
export const ReviewCard = (props: ReviewCardProps) => {
  const {
    item,
    theme = 'default',
    hideReplies = false,
    autoOpenProposedText = true,
    canReply,
    isEmailRender = false,
    actionsWrapper,
    onEditReply,
    onDeleteReply,
    renderReplyForm,
    renderDeleteReply,
    insideSurfaceCard = false,
  } = props;
  // The review's stars in the app's number locale ("4,0" on a German page).
  const { format } = useFormatNumberInLocale();
  const { author, directoryName, avatarIcon, rating, message, date, recommendation } = item;

  const [replyAtIndexHidden, setReplyAtIndexHidden] = useState<number | undefined>(undefined);
  const replies = item.replies ?? [];
  const repliesCount = replies.length;
  const hasReplySuggested = repliesCount === 1 && replies[0]?.publishingStatus === 'DRAFT' && replies[0]?.isAIGenerated;
  const [proposedReply, setProposedReply] = useState<string | undefined>(
    props.proposedReply ?? (hasReplySuggested ? (replies[0].text ?? undefined) : undefined),
  );

  const getCardStatus = (rating?: number, recommendation?: ReviewCardItem['recommendation']): ReviewCardStatus => {
    // has rating
    if (rating) {
      if (rating <= 2) {
        return 'danger';
      }
      if (rating === 3) {
        return 'neutral';
      }
      return 'success';
    }

    // has recommendation
    if (recommendation === 'negative') {
      return 'danger';
    }
    return 'success';
  };

  const cardStatus = getCardStatus(rating, recommendation);
  const isCompact = theme === 'compact';

  const getHeaderClasses = (status: ReviewCardStatus) => {
    let classes = styles.cardContainer;
    if (status === 'danger') {
      classes += ' ' + styles.bad;
    }
    if (status === 'neutral') {
      classes += ' ' + styles.neutral;
    }
    if (status === 'success') {
      classes += ' ' + styles.good;
    }

    if (theme === 'no-border') {
      classes += ` ${styles.hideBorders}`;
    }
    if (isCompact) {
      classes += ` ${styles.compactContainer}`;
    }
    if (insideSurfaceCard) {
      classes += ` ${styles.insideSurfaceCard}`;
    }
    return classes;
  };

  const getMessageClass = (replyCount: number) => {
    let classes = styles.messageContainer;
    if (replyCount === 0) {
      classes += ' ' + styles.withoutReplies;
    }
    return classes;
  };

  const svgImg = recommendation === 'positive' ? 'recommendedIcon' : 'notRecommendedIcon';
  const { SvgIcon } = useDynamicImport(`reputation/${svgImg}.svg`);
  /**
   * Return view
   * ---
   */
  return (
    <ComponentContainer
      className={classNames(
        styles.card,
        theme === 'no-border'
          ? styles.hideBorders
          : theme === 'minimal'
            ? styles.minimalTheme
            : isCompact
              ? styles.compactCard
              : undefined,
        insideSurfaceCard && styles.insideSurfaceCard,
      )}
    >
      <div className={classNames(getHeaderClasses(cardStatus))}>
        <ReviewCardHeader
          author={author}
          status={cardStatus}
          directoryName={directoryName}
          avatarIcon={avatarIcon}
          date={date}
          insideSurfaceCard={insideSurfaceCard}
          rating={rating}
          compact={isCompact}
        />
        <Render if={Boolean(rating) && !isCompact}>
          <div className={styles.rating}>
            <Text
              type={TextTypes.heading3}
              fontWeight={FontWeights.bold}
              className={mr1}
              translate={false}
              testId={'review-card-rating'}
            >
              {format(rating ?? 0, 1, 1)}
            </Text>
            <StarRating value={rating ?? 0} maxNumberOfStars={rating} size={24} color={'var(--a2900)'} />
          </div>
        </Render>
        <Render if={Boolean(recommendation)}>
          <div className={styles.recommendation}>
            <StyledSVG src={SvgIcon} className={styles.recommendationIcon} />
            <div>
              {recommendation === 'positive' ? (
                <Text fontWeight={FontWeights.bold}>{'Recommends <b>your business</b>'}</Text>
              ) : (
                <Text fontWeight={FontWeights.bold}>{"Doesn't recommends <b>your business</b>"}</Text>
              )}
            </div>
          </div>
        </Render>
        <Render if={Boolean(message)}>
          <div className={classNames(getMessageClass(repliesCount))}>
            <Text type={TextTypes.text} translate={false}>
              {message}
            </Text>
          </div>
        </Render>
        {!hideReplies &&
          replies.map((reply, index) => {
            const replyState = getReplyState(reply);
            return (
              <div className={styles.replies} key={reply.externalId ?? index}>
                {/* The reply row is hidden only while its own DRAFT text is being edited in the form below.
                    Once the draft is published, `shouldHideReply` is false and the row shows again even
                    though `replyAtIndexHidden` still points at this index (the form no longer reports a
                    visibility change for it). */}
                <Render if={!(replyState.shouldHideReply && replyAtIndexHidden === index)}>
                  <ReviewCardReply
                    reply={reply}
                    compact={isCompact}
                    isEmailRender={isEmailRender}
                    actionsWrapper={actionsWrapper}
                    onEditButtonCallback={
                      renderReplyForm || onEditReply
                        ? () => {
                            if (renderReplyForm) setProposedReply(reply.text ?? undefined);
                            onEditReply?.(index);
                          }
                        : undefined
                    }
                    onDeleteButtonCallback={
                      renderDeleteReply &&
                      (() => {
                        const modalId = ModalService.open(renderDeleteReply(reply));
                        ModalService.onModalClose(modalId, (response) => {
                          if (response?.isOk) onDeleteReply?.(index);
                        });
                      })
                    }
                  />
                </Render>
                {!isEmailRender &&
                  !!proposedReply &&
                  renderReplyForm?.({
                    autoOpen: autoOpenProposedText,
                    replyExternalId: reply.externalId ?? undefined,
                    repliesCount,
                    proposedReply,
                    mode: hasReplySuggested ? 'confirmSuggestion' : 'edit',
                    actionFinished: () => {
                      // The form unmounts when proposedReply clears, so reset the hidden row here too.
                      setReplyAtIndexHidden(undefined);
                      setProposedReply(undefined);
                    },
                    onFormVisibilityChange: (event) => {
                      if (!event?.isVisible) {
                        setReplyAtIndexHidden(undefined);
                      } else if (replyState.shouldHideReply) {
                        setReplyAtIndexHidden(index);
                      }
                    },
                  })}
              </div>
            );
          })}
        {!isEmailRender &&
          !hideReplies &&
          !proposedReply &&
          canReply &&
          renderReplyForm?.({
            autoOpen: autoOpenProposedText,
            replyExternalId: undefined,
            repliesCount,
            proposedReply: undefined,
            mode: 'publish',
            actionFinished: () => setProposedReply(undefined),
            onFormVisibilityChange: undefined,
          })}
      </div>
    </ComponentContainer>
  );
};
