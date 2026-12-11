import './Snackbar.scss';

import React from 'react';
import {
  detailsFromEvent,
  type NonCancelableChangeDetails,
  type OpenChangeHandler,
  withoutCancel,
} from '../../primitives/core/change-details';
import { Snackbar as OwnSnackbar } from '../../primitives/react/Snackbar/Snackbar';
import type { VanguardSnackbarProps } from '../_internal/mui-legacy-props';
import { useThemeDefaultProps } from '../_internal/theme-default-props';
import { dropIgnoredMuiProps } from '../_internal/warn-ignored-mui-props';
import { ComponentContainer } from '../ComponentContainer/ComponentContainer';

type SnackbarOpenChangeDetails =
  | NonCancelableChangeDetails<'timeout' | 'escape-key'>
  | (Omit<NonCancelableChangeDetails<'outside-press'>, 'event'> & { event?: MouseEvent | TouchEvent });

type Props = Omit<VanguardSnackbarProps, 'onClose'> & {
  onOpenChange?: OpenChangeHandler<SnackbarOpenChangeDetails>;
};

const MODELLED_PROPS = new Set([
  'open',
  'autoHideDuration',
  'resumeHideDuration',
  'disableWindowBlurListener',
  'anchorOrigin',
  'onOpenChange',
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
  const { onOpenChange, ...props } = dropIgnoredMuiProps(
    'Snackbar',
    useThemeDefaultProps(inProps as Record<string, unknown>, 'MuiSnackbar'),
    (name) => MODELLED_PROPS.has(name),
  ) as Props;

  return (
    <ComponentContainer className={'Snackbar-container'} data-slot="snackbar-container">
      {/* Always hand an onClose (the auto-hide timer is only scheduled with one, as in MUI's useSnackbar). */}
      <OwnSnackbar
        {...props}
        onClose={(event, reason) =>
          onOpenChange?.(false, withoutCancel(detailsFromEvent(reason, event ?? undefined)) as SnackbarOpenChangeDetails)
        }
        ref={props.ref as React.Ref<HTMLDivElement>}
      />
    </ComponentContainer>
  );
};
