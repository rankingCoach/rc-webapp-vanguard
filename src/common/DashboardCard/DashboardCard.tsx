import { InfoIcon, InfoIconProps } from '@common/InfoIcon/InfoIcon';
import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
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
  const defaultLook = useIsDefaultVanguardLook();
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
            <Text color={titleColor ?? '--fn-fg'} fontWeight={defaultLook ? FontWeights.bold : FontWeights.medium}>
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
