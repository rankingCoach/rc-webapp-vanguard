import './MenuItem.scss';

import type { MenuItemProps as MuiMenuItemProps } from '@mui/material';
import { IconNames } from '@vanguard/Icon';
import { Icon, IconProps } from '@vanguard/Icon/Icon';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import { MenuOption } from '../../primitives/react/Menu/MenuOption';
import { sxToStyle } from '../../primitives/react/sx-compat';
import { warnIgnoredMuiProps } from '../_internal/warn-ignored-mui-props';

// MUI out (2026-11-29): MUI MenuItem props with 0 real uses stay in the types and are ignored with a dev warning.
const IGNORED_MUI_PROPS = [
  'autoFocus',
  'classes',
  'focusVisibleClassName',
  'disableRipple',
  'disableTouchRipple',
  'focusRipple',
  'TouchRippleProps',
  'touchRippleRef',
  'component',
] as const;

export type MenuItemIconPosition = 'before' | 'after';

export type MenuItemProps = {
  testId?: string;
  className?: string;
  textType?: TextTypes;
  icon?: IconNames;
  iconProps?: Omit<IconProps, 'children'>;
  iconPosition?: MenuItemIconPosition;
  useActiveIcon?: boolean;
} & Omit<MuiMenuItemProps, 'className'>;

export const MenuItem = ({
  testId,
  className,
  children,
  textType = TextTypes.text,
  icon,
  iconProps,
  iconPosition = 'before',
  useActiveIcon = false,
  ...rest
}: MenuItemProps) => {
  const text = typeof children === 'string' ? <Text type={textType}>{children}</Text> : children;

  const isSelected = rest.selected;
  const resolvedIcon = icon && useActiveIcon ? (`${icon}-active` as IconNames) : icon;
  const iconColor = isSelected ? 'var(--fn-fg-cta)' : undefined;
  const iconEl = resolvedIcon ? (
    <Icon color={iconColor} {...iconProps}>
      {resolvedIcon}
    </Icon>
  ) : null;

  const content = iconEl ? (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        width: '100%',
        gap: 8,
        justifyContent: iconPosition === 'after' ? 'space-between' : 'flex-start',
      }}
    >
      {iconPosition === 'before' && iconEl}
      {text}
      {iconPosition === 'after' && iconEl}
    </div>
  ) : (
    text
  );

  // The own option renders in every host (own-core popups such as Menu and the Select menu) and standalone; the MUI
  // route outside an own host is gone (0 real uses).
  const restProps = rest as typeof rest & Record<string, unknown>;
  warnIgnoredMuiProps(
    'MenuItem',
    IGNORED_MUI_PROPS.filter((name) => restProps[name] !== undefined),
  );
  const {
    autoFocus: _autoFocus,
    classes: _classes,
    focusVisibleClassName: _fvc,
    disableRipple: _dr,
    disableTouchRipple: _dtr,
    focusRipple: _fr,
    TouchRippleProps: _trp,
    touchRippleRef: _trr,
    component: _component,
    sx,
    style,
    role,
    ...optionProps
  } = restProps;
  return (
    <MenuOption
      data-testid={testId}
      className={className}
      style={sx || style ? { ...sxToStyle(sx as never, 'MenuItem'), ...(style as React.CSSProperties) } : undefined}
      {...(optionProps as Record<string, unknown>)}
      // MUI MenuItem's default role (an explicit undefined still gets it); Select clones options with role="option".
      role={(role as string | undefined) ?? 'menuitem'}
    >
      {content}
    </MenuOption>
  );
};
