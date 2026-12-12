import { classNames } from '@helpers/classNames';
import { dataFlag } from '@helpers/data-attributes';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Text, TextProps } from '@vanguard/Text/Text';
import React from 'react';

import styles from './Link.module.scss';

export type LinkProps = {
  href?: string;
  onClick?: () => void;
  iconLeft?: boolean;
  newTabIcon?: boolean; // @todo rename to iconRight
  iconName?: IconNames;
  target?: '_blank' | '_self';
} & TextProps;

export const Link = (props: LinkProps) => {
  const {
    href,
    newTabIcon,
    iconLeft,
    onClick,
    target = '_self',
    color = 'var(--fn-fg-cta, var(--link-default-ink))',
    iconName = IconNames.newTab,
    disabled,
    ...other
  } = props;

  const getColor = () => {
    if (disabled) {
      return 'var(--n300, var(--link-disabled-ink))';
    } else if (color) {
      return color;
    } else {
      return 'var(--fn-fg-cta, var(--link-default-ink))';
    }
  };

  return (
    <a
      href={disabled ? undefined : href}
      target={target}
      className={classNames(styles.link, disabled ? styles.disabled : '')}
      data-slot={'link'}
      data-disabled={dataFlag(disabled)}
      rel="noreferrer"
      role={'link'}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : undefined}
      onClick={(event) => {
        if (disabled) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        onClick?.();
      }}
    >
      {iconLeft && (
        <Icon color={getColor()} className={styles.icon}>
          {iconName}
        </Icon>
      )}

      <Text color={getColor()} {...other} />

      {newTabIcon && (
        <Icon color={getColor()} className={styles.icon}>
          {iconName}
        </Icon>
      )}
    </a>
  );
};
