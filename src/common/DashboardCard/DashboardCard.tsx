import { InfoIcon, InfoIconProps } from '@common/InfoIcon/InfoIcon';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { IconSize } from '@vanguard/Icon/Icon';
import { FontWeights, Text } from '@vanguard/Text/Text';
import classNames from 'classnames';
import React from 'react';

import styles from './DashboardCard.module.scss';

export type DashboardCardProps = {
  children: React.ReactNode;
  title?: string;
  titleColor?: string;
  infoIconProps?: InfoIconProps;
  noPadding?: boolean;
  flat?: boolean;
  className?: string;
  slots?: {
    TitleRight?: React.ReactNode;
  };
  padding?: string | number;
};

export const DashboardCard = (props: DashboardCardProps) => {
  const {
    children,
    title,
    infoIconProps,
    noPadding: disablePadding,
    flat = false,
    className,
    titleColor,
    slots = {},
    padding,
  } = props;
  const { TitleRight } = slots;

  const shouldRenderInfoIcon = !!infoIconProps && (!!infoIconProps.title || !!infoIconProps.message);

  return (
    <ComponentContainer
      data-slot={'dashboard-card'}
      className={classNames(
        styles.container,
        disablePadding ? styles.noPadding : undefined,
        flat ? styles.flat : undefined,
        className,
        title && infoIconProps ? styles.withTitleAndInfoIcon : undefined,
      )}
      style={{ padding: padding }}
    >
      <div data-slot={'dashboard-card-header'} className={styles.titleContainer}>
        {title && (
          <div data-slot={'dashboard-card-title'} className={styles.title}>
            {/* The default title colour is a variable of the card's stylesheet: --fn-fg-light, --fn-fg under the design language. */}
            <Text color={titleColor ?? '--dashboard-card-title-color'} fontWeight={FontWeights.medium}>
              {title}
            </Text>
            {TitleRight && <>{TitleRight}</>}
          </div>
        )}
        {shouldRenderInfoIcon && (
          <div data-slot={'dashboard-card-info'} className={styles.infobox}>
            <InfoIcon size={IconSize.small} {...infoIconProps} />
          </div>
        )}
      </div>
      <div data-slot={'dashboard-card-content'} className={styles.childrenContainer}>
        {children}
      </div>
    </ComponentContainer>
  );
};
