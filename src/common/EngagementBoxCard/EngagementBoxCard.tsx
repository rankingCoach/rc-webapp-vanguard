import React from 'react';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Link } from '@vanguard/Link/Link';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import styles from './EngagementBoxCard.module.scss';

export interface EngagementBoxCardProps {
  name: string;
  total: number | string;
  /** Shown in a filled circle before the count and on the create button, like the former statistics tile. */
  iconName: IconNames;
  iconFillColor?: string;
  description: string;
  /** The create action is rendered only with both of these (Social always passes them). */
  ctaText?: string;
  onCtaClick?: () => void;
  /** "See posts" / "See events": opens the list, like the link of the former statistics tile. Rendered only with both. */
  linkText?: string;
  onLinkClick?: () => void;
  className?: string;
  testId?: string;
}

/** A dashboard Social card: name, count, description, the list link and a muted create button. */
export const EngagementBoxCard = (props: EngagementBoxCardProps) => {
  const {
    name,
    total,
    iconName,
    iconFillColor = '--p400',
    description,
    ctaText,
    onCtaClick,
    linkText,
    onLinkClick,
    className,
    testId,
  } = props;

  const hasDesignLanguage = useHasDesignLanguageAttribute();
  // Design language (GST-55): the whole card opens its list (the list link stretches over the card).
  const opensList = hasDesignLanguage && !!linkText && !!onLinkClick;

  return (
    <SurfaceCard padded className={classNames(styles.card, opensList && styles.opensList, className)} testId={testId}>
      <div className={styles.summary}>
        <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold}>
          {name}
        </Text>
        <div className={styles.total}>
          {hasDesignLanguage ? (
            // Design language (GST-55): the count's icon in a tinted 40 px tile with the accent glyph.
            <span className={styles.iconTile} data-testid={testId ? `${testId}_IconTile` : undefined}>
              <Icon type={IconSize.small} color={'--vgk-role-accent'}>
                {iconName}
              </Icon>
            </span>
          ) : (
            <Icon type={IconSize.small} color={'--n000'} fillColor={iconFillColor} hasCircle={true} circleSize={32}>
              {iconName}
            </Icon>
          )}
          <Text type={TextTypes.heading2} fontWeight={FontWeights.bold} translate={false}>
            {total}
          </Text>
        </div>
        <Text type={TextTypes.textHelp} color={'var(--fn-fg-light)'}>
          {description}
        </Text>
        {linkText && onLinkClick && (
          <div className={styles.link}>
            <Link
              testId={testId ? `${testId}_Link` : undefined}
              newTabIcon={true}
              iconName={IconNames.arrowRight}
              type={TextTypes.textHelp}
              onClick={onLinkClick}
            >
              {linkText}
            </Link>
          </div>
        )}
      </div>
      {ctaText && onCtaClick && (
        <div className={styles.cta}>
          <Button
            type={ButtonTypes.muted}
            size={ButtonSizes.large}
            iconLeft={iconName}
            onClick={onCtaClick}
            testId={testId ? `${testId}_CTA` : undefined}
          >
            {ctaText}
          </Button>
        </div>
      )}
    </SurfaceCard>
  );
};

/** Loading shape of an EngagementBoxCard. */
export const EngagementBoxCardPlaceholder = (props: { className?: string }) => {
  const { className } = props;

  return (
    <SurfaceCard padded className={classNames(styles.card, className)}>
      <Skeleton type={SkeletonTypes.rectangle} className={styles.placeholderName} />
      <Skeleton type={SkeletonTypes.rectangle} className={styles.placeholderTotal} />
      <Skeleton type={SkeletonTypes.rectangle} className={styles.placeholderDescription} />
      <Skeleton type={SkeletonTypes.rectangle} className={styles.placeholderButton} />
    </SurfaceCard>
  );
};
