import './Snackbar.scss';

import React from 'react';
import { Snackbar as OwnSnackbar } from '../../primitives/react/Snackbar/Snackbar';
import type { VanguardSnackbarProps as SnackbarProps } from '../_internal/mui-legacy-props';
import { useThemeDefaultProps } from '../_internal/theme-default-props';
import { dropIgnoredMuiProps } from '../_internal/warn-ignored-mui-props';
import { ComponentContainer } from '../ComponentContainer/ComponentContainer';

type Props = {} & SnackbarProps;

const MODELLED_PROPS = new Set([
  'open',
  'autoHideDuration',
  'resumeHideDuration',
  'disableWindowBlurListener',
  'anchorOrigin',
  'onClose',
  'children',
  'message',
  'action',
  'className',
  'style',
  'TransitionComponent',
  'transitionDuration',
  'key',
  'ref',
  'onMouseEnter',
  'onMouseLeave',
  'onFocus',
  'onBlur',
]);

export const Snackbar = (inProps: Props) => {
  // MUI's useThemeProps semantics without importing MUI (src/core/_internal/theme-default-props.ts, option 5.3).
  // MUI out (2026-11-29): MUI-only props (slots, slotProps, ContentProps, ClickAwayListenerProps, TransitionProps,
  // componentsProps, classes, sx; 0 real uses) stay in the types but are ignored with a dev warning.
  const props = dropIgnoredMuiProps(
    'Snackbar',
    useThemeDefaultProps(inProps as Record<string, unknown>, 'MuiSnackbar'),
    (name) => MODELLED_PROPS.has(name),
  ) as Props;

  return (
    <ComponentContainer className={'Snackbar-container'} data-slot="snackbar-container">
      {/* Always hand an onClose (the auto-hide timer is only scheduled with one, as in MUI's useSnackbar). */}
      <OwnSnackbar
        {...props}
        onClose={(event, reason) => props.onClose?.(event as never, reason)}
        ref={props.ref as React.Ref<HTMLDivElement>}
      />
    </ComponentContainer>
  );
};
