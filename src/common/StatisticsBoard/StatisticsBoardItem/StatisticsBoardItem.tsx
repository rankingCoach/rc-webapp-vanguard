import { ComingSoonCard } from '@common/ComingSoonCard/ComingSoonCard';
import { alignItemsCenter, dFlex, gap1, mb1, pb0_5, pb1_5 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { Button, ButtonTypes, ButtonSizes } from '@vanguard/Button/Button';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Link } from '@vanguard/Link/Link';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

import styles from './StatisticsBoardItem.module.scss';

export enum CardType {
  chat = 'chat',
  posts = 'posts',
  events = 'events',
  offers = 'offers',
  products = 'products',
}

/**
 * Props
 * ---------------------------------------------------------------------------------------------------------------------
 */
type CtaProps = {
  ctaIcon?: IconNames;
  ctaText?: string;
  ctaOnClick?: string | (() => void);
  ctaDisabled?: boolean;
  ctaIsLoading?: boolean;
};

type CardProps = {
  total?: number | string;
  linkText?: string;
  linkHref?: string;
  /**
   * Owns every navigation of the item: the link, a string `cardOnClick` and a string `ctaOnClick` each hand it their
   * href (e.g. to the host router). Without it those set `window.location.href` (4.0).
   */
  onLinkNavigate?: (href?: string) => void;
  title: string;
  description: string;
  iconName?: IconNames;
  iconColor?: string;
  iconFillColor?: string;
  cardOnClick?: string | (() => void);
  bgIcon?: IconNames;
  comingSoon?: boolean;
  type?: CardType;
  comingSoonIllustration?: React.ReactNode;
};

export type StatisticsBoardItemProps = {
  testId?: string;
  disabled?: boolean;
  empty?: boolean;
  showSubtitle?: boolean;
  iconRotate?: number;
  variant?: 'standard' | 'colorful';
} & CtaProps &
  CardProps;

/**
 * Component
 * ---------------------------------------------------------------------------------------------------------------------
 */
export const StatisticsBoardItem = (props: StatisticsBoardItemProps) => {
  const {
    type,
    empty = false,
    testId = 'StatisticsBoardItem',
    total,
    disabled,
    title,
    description,
    iconName,
    linkText,
    linkHref,
    onLinkNavigate,
    ctaText,
    ctaIsLoading,
    ctaDisabled,
    ctaOnClick,
    cardOnClick,
    ctaIcon,
    iconFillColor,
    iconColor,
    bgIcon,
    comingSoon,
    showSubtitle = true,
    iconRotate = 0,
    variant = 'standard',
  } = props;

  /**
   * Functions
   */
  const navigateTo = (href: string) => {
    if (onLinkNavigate) {
      onLinkNavigate(href);
    } else {
      window.location.href = href;
    }
  };

  const navigateLink = () => {
    if (onLinkNavigate) {
      onLinkNavigate(linkHref);
    } else if (linkHref) {
      window.location.href = linkHref;
    }
  };

  // The nested link's click bubbles here first. With its own target it navigates once and stays out of the card's
  // action; a plain click goes to `onLinkNavigate` (SPA), a modified one (new tab) keeps the native href. Without a
  // target it bubbles on to the card, whose action it was before (e.g. `cardOnClick` with a "Reply" link).
  const onLinkClick = (event: React.MouseEvent) => {
    if (onLinkNavigate) {
      event.stopPropagation();
      const opensElsewhere = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
      if (!opensElsewhere) {
        event.preventDefault();
        onLinkNavigate(linkHref);
      }
      return;
    }
    if (linkHref) {
      event.stopPropagation();
    }
  };

  const onCardClick = () => {
    if (typeof cardOnClick === 'string') {
      navigateTo(cardOnClick ?? '#');
      return;
    }
    navigateLink();

    cardOnClick && cardOnClick();
  };

  const onCtaClick = () => {
    if (typeof ctaOnClick === 'string') {
      navigateTo(ctaOnClick ?? '#');
      return;
    }

    ctaOnClick && ctaOnClick();
  };

  /**
   * Getters
   */
  const getCardIconColor = () => {
    if (empty) {
      return '--p400';
    }
    if (iconColor) {
      return iconColor;
    }
    return '--n000';
  };

  const getCardIconFillColor = () => {
    if (disabled && !empty) {
      return '--n400';
    }
    if (empty) {
      return '--p100';
    }
    if (iconFillColor) {
      return iconFillColor;
    }
    return '--p400';
  };

  const disabledStyle = disabled ? styles.disabled : null;
  const emptyStyle = empty ? styles.empty : null;

  if (comingSoon) {
    return <ComingSoonCard type={type} />;
  }

  /**
   * Return view
   * ---
   */
  return (
    <ComponentContainer testId={testId} className={classNames(styles.container, disabledStyle, emptyStyle)}>
      {empty && bgIcon && (
        <div className={styles.cardBg}>
          <Icon
            type={IconSize.small}
            forceSize={'100%'}
            color={'color-mix(in srgb, var(--fn-bg-dark) 10%, transparent)'}
          >
            {bgIcon}
          </Icon>
        </div>
      )}

      <div className={classNames(styles.card, variant === 'colorful' && styles.colorful)} onClick={onCardClick}>
        <div className={classNames(dFlex, gap1, alignItemsCenter, mb1)}>
          <span
            style={iconRotate !== 0 ? { transform: `rotate(${iconRotate}deg)`, display: 'inline-flex' } : undefined}
          >
            <Icon
              type={IconSize.small}
              color={getCardIconColor()}
              fillColor={getCardIconFillColor()}
              hasCircle={true}
              circleSize={32}
              className={styles.icon}
            >
              {iconName ?? IconNames.add}
            </Icon>
          </span>

          {total !== undefined && (
            <Text fontWeight={FontWeights.bold} type={TextTypes.heading3} className={styles.text} translate={false}>
              {total}
            </Text>
          )}
        </div>

        {title && (
          <Text
            fontWeight={FontWeights.medium}
            type={TextTypes.textHelp}
            color={variant === 'colorful' ? iconFillColor : '--fn-fg'}
            className={classNames(styles.text, pb0_5)}
          >
            {title}
          </Text>
        )}

        {showSubtitle && (
          <Text
            fontWeight={FontWeights.regular}
            type={empty ? TextTypes.textHelp : TextTypes.textCaption}
            color={empty ? '--fn-fg' : '--fn-fg-light'}
            className={classNames(styles.text, pb1_5)}
          >
            {description}
          </Text>
        )}

        {linkText && !empty && (
          <div className={styles.link} onClick={onLinkClick}>
            <Link
              testId={`${testId}_Link`}
              newTabIcon={true}
              iconName={IconNames.arrowRight}
              type={TextTypes.textHelp}
              className={styles.text}
              href={linkHref}
            >
              {linkText}
            </Link>
          </div>
        )}
      </div>

      {!empty && ctaText && (
        <div className={styles.ctaContainer}>
          <Button
            size={ButtonSizes.extraLarge}
            testId={`${testId}_Button`}
            className={styles.cta}
            iconLeft={ctaIcon || iconName || IconNames.add}
            iconColor={disabled ? '--fn-fg-lightest' : '--p400'}
            iconFillColor={'--p100'}
            iconHasCircle={true}
            type={ButtonTypes.default}
            textType={TextTypes.text}
            fontWeight={FontWeights.regular}
            textWrap={'no-wrap'}
            hoverColor={'--p400'}
            color={'--fn-fg'}
            iconLargeOnHover={true}
            onClick={onCtaClick}
            isLoading={ctaIsLoading}
            disabled={ctaDisabled}
          >
            {!disabled ? ctaText : 'Coming soon'}
          </Button>
        </div>
      )}
    </ComponentContainer>
  );
};
