import './Toolbar.scss';

import type { ToolbarProps } from '@mui/material/Toolbar';
import React from 'react';
import { OwnToolbar } from '../../primitives/react/AppBar/AppBar';
import { dropIgnoredMuiProps } from '../_internal/warn-ignored-mui-props';
import { ComponentContainer } from '../ComponentContainer/ComponentContainer';

type Props = Omit<ToolbarProps, 'component'>;

/**
 * Props the own Toolbar models (rc-webapp's Navbar: className). MUI out (2026-11-29): any other prop (sx, component,
 * classes, ...; 0 real uses) is ignored with a dev warning.
 */
const OWN_PROPS = new Set(['children', 'className', 'style', 'disableGutters', 'variant', 'ref', 'id', 'role']);
const isModelled = (k: string) => OWN_PROPS.has(k) || k.startsWith('aria-') || /^on[A-Z]/.test(k);

export const Toolbar = (inProps: Props) => {
  const props = dropIgnoredMuiProps('Toolbar', inProps as Record<string, unknown>, isModelled);
  return (
    <ComponentContainer className={'Toolbar-container'} data-slot="toolbar-container">
      <OwnToolbar {...(props as React.ComponentProps<typeof OwnToolbar>)} />
    </ComponentContainer>
  );
};
