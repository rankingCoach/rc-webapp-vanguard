import styles from './ReviewCardHeader.module.scss';
import { useFormatDateBasedOnLocale } from '@custom-hooks/use-format-date-based-on-locale';
import { useFormatNumberInLocale } from '@custom-hooks/use-format-number-in-locale';
import { dFlex, mr0_5 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { translationService } from '@services/translation.service';
import { Avatar } from '@vanguard/Avatar';
import { Popover } from '@vanguard/Popover';
import { Render } from '@vanguard/Render';
import { StarRating } from '@vanguard/StarRating';
import { StatusBadge } from '@vanguard/StatusBadge';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React, { useMemo } from 'react';
import { ReviewCardStatus } from '../ReviewCard';

type ReviewCardHeaderProps = {
  author: string;
  date: string;
  directoryName: string;
  avatarIcon: string;
  status: ReviewCardStatus;
  /** The numeric rating, shown next to the icon/name row in `compact` — omitted (no stars) by the default theme. */
  rating?: number;
  /** The ADO chat presentation (`ReviewCard` theme `"compact"`, owner 2026-10-26): icon + name + stars on one row,
   * no "From %directoryName%" line — the icon carries the platform as a tooltip and accessible label instead. */
  compact?: boolean;
  /** Inside a SurfaceCard (cards layouts): a long author or directory name truncates instead of widening the card. */
  insideSurfaceCard?: boolean;
};

export const ReviewCardHeader = (props: ReviewCardHeaderProps) => {
  const { author, directoryName, date, status, avatarIcon, rating, compact = false, insideSurfaceCard = false } = props;

  const formatDateBasedOnLocale = useFormatDateBasedOnLocale();
  const { format } = useFormatNumberInLocale();

  const parsedDate: string | undefined = useMemo(() => {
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
  }, [date, formatDateBasedOnLocale]);

  const getStatusText = (status: ReviewCardStatus) => {
    if (status === 'danger') {
      return 'Bad';
    }
    if (status === 'neutral') {
      return 'Neutral';
    }
    return 'Good';
  };

  /**
   * Compact (ADO chat, owner 2026-10-26): icon + name + stars share one row (the rating wraps under the row when
   * the width doesn't fit both), the chip + date sit on a second, compact row — no "From %directoryName%" line, the
   * platform name moves to the icon's tooltip + accessible label instead.
   */
  if (compact) {
    const accessiblePlatformName = directoryName ? translationService.get(directoryName).value : undefined;
    return (
      <div className={styles.headerCompact}>
        <div className={styles.topRow}>
          <div className={styles.identity}>
            <Popover message={directoryName} position="top">
              <span className={styles.platformIcon} role="img" aria-label={accessiblePlatformName}>
                <Avatar icon={avatarIcon} size={'small'} />
              </span>
            </Popover>
            <Text
              type={TextTypes.textIntro}
              fontWeight={FontWeights.medium}
              textWrap={'no-wrap'}
              ellipsis={true}
              translate={false}
              className={styles.name}
            >
              {author}
            </Text>
          </div>
          <Render if={typeof rating === 'number' && rating > 0}>
            <div className={styles.ratingCompact}>
              <Text
                type={TextTypes.text}
                fontWeight={FontWeights.medium}
                translate={false}
                testId={'review-card-header-rating'}
              >
                {format(rating ?? 0, 1, 1)}
              </Text>
              <StarRating readonly value={rating ?? 0} maxNumberOfStars={5} size={14} color={'var(--a2900)'} />
            </div>
          </Render>
        </div>
        <div className={styles.metaRow}>
          <StatusBadge status={status} text={getStatusText(status)} hideIcon={true} variant="small" />
          <Render if={!!parsedDate}>
            <Text type={TextTypes.textCaption} color={'var(--fn-fg-lightest)'} translate={false}>
              {parsedDate}
            </Text>
          </Render>
        </div>
      </div>
    );
  }

  /**
   * Return view
   * ---
   */
  return (
    <div className={styles.header}>
      <div className={styles.headerAvatar}>
        <Avatar icon={avatarIcon} size={'medium'} />
      </div>

      <div className={classNames(styles.sourceContainer, insideSurfaceCard && styles.insideSurfaceCard)}>
        <Text
          type={TextTypes.textIntro}
          fontWeight={FontWeights.medium}
          textWrap={'no-wrap'}
          ellipsis={true}
          translate={false}
        >
          {author}
        </Text>

        <div className={dFlex}>
          <Text
            type={TextTypes.textHelp}
            className={classNames(mr0_5, insideSurfaceCard && styles.fromPrefix)}
            color={'var(--fn-fg-lightest)'}
          >
            From
          </Text>
          <Text
            type={TextTypes.textHelp}
            className={insideSurfaceCard ? styles.directoryName : undefined}
            textWrap={insideSurfaceCard ? 'no-wrap' : undefined}
            ellipsis={insideSurfaceCard}
            color={'var(--fn-fg-lightest)'}
          >
            {directoryName}
          </Text>
        </div>
      </div>

      <div className={styles.statusContainer}>
        <StatusBadge status={status} text={getStatusText(status)} hideIcon={true} />
        <Render if={!!parsedDate}>
          <Text type={TextTypes.textHelp} className={styles.ReputationReviewsDate} translate={false}>
            {parsedDate}
          </Text>
        </Render>
      </div>
    </div>
  );
};
