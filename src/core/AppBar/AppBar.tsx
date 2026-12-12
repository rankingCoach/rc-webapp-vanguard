import './AppBar.scss';

import type { AppBarProps } from '@mui/material/AppBar';
import React from 'react';
import { OwnAppBar } from '../../primitives/react/AppBar/AppBar';
import { useThemeDefaultProps } from '../_internal/theme-default-props';
import { dropIgnoredMuiProps } from '../_internal/warn-ignored-mui-props';
import { ComponentContainer } from '../ComponentContainer/ComponentContainer';

type Props = Omit<AppBarProps, 'component'>;

/**
 * Props the own AppBar models (rc-webapp's Navbar: ref, className, position, style). MUI out (2026-11-29): any other
 * prop (sx, classes, elevation, square, variant, component, ...; 0 real uses) is ignored with a dev warning.
 */
const OWN_PROPS = new Set([
  'children',
  'className',
  'style',
  'position',
  'color',
  'enableColorOnDark',
  'ref',
  'id',
  'role',
]);
const isModelled = (k: string) => OWN_PROPS.has(k) || k.startsWith('aria-') || /^on[A-Z]/.test(k);

export const AppBar = (inProps: Props) => {
  // MUI's useThemeProps semantics without importing MUI (src/core/_internal/theme-default-props.ts, option 5.3).
  const props = dropIgnoredMuiProps(
    'AppBar',
    useThemeDefaultProps(inProps as Record<string, unknown>, 'MuiAppBar'),
    isModelled,
  ) as Props;

  return (
    <ComponentContainer className={'AppBar-container'} data-slot="app-bar-container">
      <OwnAppBar {...(props as React.ComponentProps<typeof OwnAppBar>)} />
    </ComponentContainer>
  );
};
