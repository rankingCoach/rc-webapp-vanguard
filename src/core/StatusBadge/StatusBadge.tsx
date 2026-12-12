import { classNames } from '@helpers/classNames';
import { parseCssVariable } from '@helpers/css-variables-parser';
import { useHasDesignLanguageAttribute, useIsDefaultVanguardLook } from '@helpers/is-design-language';
import { AnimatedConditional } from '@vanguard/AnimatedConditional/AnimatedConditional';
import { IconNames } from '@vanguard/Icon/IconNames';
import { StatusBadgeIcon } from '@vanguard/StatusBadge/StatusBadgeIcon/StatusBadgeIcon';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

import { getColorsBasedOnStatus, getLargeBadgePaint } from './status-badge-get-colors-based-on-status';
import styles from './StatusBadge.module.scss';
// import { ReviewSourcesFilterStatus } from "@components/reputation/ReputationReviewSources/utils/review-source-status-config";

export type StatusBadgeBoostStatus = 'active' | 'paused' | 'deleted' | 'archived' | 'draft';
//TODO FIX ME
export type StatusBadgeReviewStatus = any; //ReviewSourcesFilterStatus;

export type StatusBadgePostStatus =
  | 'live'
  | 'pending_verification'
  | 'not_approved'
  | 'scheduled'
  | 'past'
  | 'publishing'
  | 'published'
  | 'draft'
  | 'published_variant';
export type StatusBadgeStatus =
  | 'danger'
  | 'info'
  | 'warning'
  | 'success'
  | 'publishing'
  | 'publishingStatic'
  | 'neutral'
  | 'limitExcedeed'
  | 'ai'
  | 'ado'
  | StatusBadgePostStatus
  | StatusBadgeBoostStatus
  | 'sent'
  | 'queued'
  | 'not_sent'
  | 'deleted'
  | 'connected'
  | StatusBadgeReviewStatus;

// | StatusBadgeReviewStatus;
export type StatusBadgeIconVariant = 'normal' | 'reverse' | 'none';
export type StatusBadgeSize = 'default' | 'compact';

export interface StatusBadgeProps {
  status: StatusBadgeStatus;
  text: string;
  translate?: boolean;
  className?: string;
  fontWeight?: FontWeights;
  numberValue?: number;
  icon?: IconNames;
  hideIcon?: boolean;
  /**
   * `glass`: the dark glass label for photos (dark translucent fill with a backdrop blur, white 12px text, 24px tall).
   * Text only: `status`, the icon props and `size` are ignored.
   */
  variant?: 'small' | 'big' | 'glass';
  /** Only applies to the `small` variant. `compact`: 18px tall, 11px bold text. */
  size?: StatusBadgeSize;
  iconVariant?: StatusBadgeIconVariant;
  isBlurred?: boolean;
  borderRadius?: number;
  capitalizeStatus?: boolean;
}

const COMPACT_FONT_SIZE = 11;
const badgeTones: Record<string, string> = {
  '--s100': 'success',
  '--w100': 'warning',
  '--e100': 'danger',
  '--n100': 'neutral',
  '--fn-bg': 'neutral',
  '--i100': 'accent',
};

export const StatusBadge = (props: StatusBadgeProps) => {
  const {
    status,
    text,
    translate = true,
    numberValue,
    icon,
    className,
    variant = 'small',
    size = 'default',
    iconVariant = 'normal',
    hideIcon = false,
    capitalizeStatus = false,
    isBlurred,
    fontWeight,
    borderRadius,
  } = props;

  const designLanguage = useHasDesignLanguageAttribute();
  const defaultLook = useIsDefaultVanguardLook();
  const glassInk = defaultLook
    ? 'var(--fn-fg-on-dark, var(--status-badge-glass-ink))'
    : '--fn-fg-on-dark';
  let { iconColor, iconName } = getColorsBasedOnStatus(status);
  const { reverseColor, textColor, bgColor, borderColor, glowColor } = getColorsBasedOnStatus(status);
  if (icon) {
    iconName = icon;
  }

  const hasNumberValue = numberValue !== undefined;
  const hasIconReverse = iconVariant === 'reverse';
  if (hasIconReverse) {
    iconColor = bgColor;
  }

  if (variant === 'glass') {
    return (
      <div className={classNames(className, styles.glass)} data-slot={'status-badge'} data-variant={variant}>
        <Text
          type={TextTypes.textCaption}
          color={glassInk}
          fontWeight={fontWeight}
          textWrap={'no-wrap'}
          ellipsis
          translate={translate}
        >
          {text}
        </Text>
      </div>
    );
  }

  const isCompact = size === 'compact';
  const color = glowColor ? `var(${glowColor})` : `var(${iconColor}-rgb)`;
  if (variant === 'big') {
    const statusInk = hasIconReverse ? reverseColor : iconColor;
    const labelInk = defaultLook ? getLargeBadgePaint(statusInk, bgColor).ink : statusInk;
    return (
      <div
        className={classNames(className, styles.statusIcon)}
        data-slot={'status-badge'}
        data-variant={variant}
        data-status={status}
      >
        <div
          className={styles.gradient}
          style={{
            boxShadow: `0px -48px 56px rgba(${color}, 0.15), 
                        0px -24px 48px rgba(${color}, 0.18),
                        0px -16px 24px rgba(${color}, 0.2)`,
          }}
        />
        <div className={styles.mask} />
        <AnimatedConditional condition={!hideIcon} animation={'none'}>
          <StatusBadgeIcon
            variant={'big'}
            status={status}
            hasIconReverse={hasIconReverse}
            iconVariant={iconVariant}
            iconName={iconName}
          />
        </AnimatedConditional>
        <div className={classNames(styles.mask2)}>
          <Text
            isBlurred={isBlurred}
            type={TextTypes.textIntro}
            fontWeight={FontWeights.bold}
            color={labelInk}
            translate={translate}
          >
            {text}
          </Text>
        </div>
      </div>
    );
  }

  const hasIcon = !hideIcon && iconVariant !== 'none';
  const spinning = hasIcon && (status === 'publishing' || status === 'queued');
  const tone = spinning ? 'accent' : badgeTones[bgColor];
  const useTone = designLanguage && Boolean(tone);
  const toneFill = spinning ? '--i100' : bgColor;
  const toneInk = spinning ? '--i900' : textColor;
  const usePairedDangerPaint = defaultLook && size === 'default' && tone === 'danger';
  const defaultLabelStyle = designLanguage ? {
    style: {
      display: 'block',
      color: useTone ? 'inherit' : parseCssVariable(textColor),
      fontWeight: 'var(--vanguard-status-badge-weight, 400)',
    },
  } : {};
  const labelStyle = designLanguage ? {
    style: {
      ...defaultLabelStyle.style,
      fontWeight: fontWeight ? { regular: 400, medium: 500, bold: 700 }[fontWeight] : defaultLabelStyle.style?.fontWeight,
      ...(isCompact && {
        whiteSpace: 'nowrap' as const,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        wordBreak: 'initial' as const,
        maxWidth: '100%',
      }),
    },
  } : {};

  return (
    <div
      className={classNames(
        className,
        isBlurred ? styles.isBlurred : '',
        hideIcon ? styles.statusBadgeNoIcon : styles.statusBadge,
        iconVariant === 'none' ? styles.statusBadgeNoneIcon : undefined,
        isCompact ? styles.compact : undefined,
      )}
      data-slot={'status-badge'}
      data-variant={variant}
      data-size={size}
      data-status={status}
      data-tone={tone}
      style={{
        backgroundColor: useTone
          ? (usePairedDangerPaint ? 'var(--dl-tag-fill)' : `var(${toneFill}, var(--dl-tag-fill))`)
          : `var(${bgColor})`,
        color: useTone ? (usePairedDangerPaint ? 'var(--dl-tag-fg)' : `var(${toneInk}, var(--dl-tag-fg))`) : undefined,
        border: borderColor && !useTone ? `1px solid var(${borderColor})` : '',
        borderRadius: borderRadius,
        ...(usePairedDangerPaint && { '--status-badge-host-ink': `var(${toneInk})` }),
      } as React.CSSProperties}
    >
      <AnimatedConditional condition={!hideIcon && !useTone} animation={'none'}>
        <StatusBadgeIcon
          variant={'small'}
          status={status}
          hasIconReverse={hasIconReverse}
          iconVariant={iconVariant}
          iconName={iconName}
          compact={isCompact}
        />
      </AnimatedConditional>
      <Text
        type={TextTypes.textCaption}
        isBlurred={isBlurred}
        fontWeight={fontWeight ?? (isCompact ? FontWeights.bold : undefined)}
        fontSize={isCompact && !designLanguage ? COMPACT_FONT_SIZE : undefined}
        capitalize={capitalizeStatus}
        color={textColor}
        textWrap={isCompact ? 'no-wrap' : 'wrap'}
        ellipsis={isCompact}
        className={isCompact ? styles.compactLabel : undefined}
        translate={translate}
        {...labelStyle}
      >
        {text}
      </Text>
      <AnimatedConditional condition={hasNumberValue}>
        <div className={classNames(hasNumberValue ? styles.ml1 : '')} data-slot={'status-badge-value'}>
          <Text
            isBlurred={isBlurred}
            fontWeight={FontWeights.bold}
            translate={false}
            color={textColor}
            type={TextTypes.textCaption}
            fontSize={isCompact && !designLanguage ? COMPACT_FONT_SIZE : undefined}
            {...defaultLabelStyle}
          >
            {numberValue}
          </Text>
        </div>
      </AnimatedConditional>
    </div>
  );
};
