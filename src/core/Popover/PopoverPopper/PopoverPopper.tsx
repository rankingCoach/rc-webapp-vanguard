import './PopoverPopper.scss';

import type { PopperProps } from '@mui/material';
import React from 'react';
import { OwnPopper, OwnPopperProps } from '../../../primitives/react/Popper/Popper';
import { resolvePopperOptions } from '../../../primitives/react/Popper/popper-options';
import { warnIgnoredMuiProps } from '../../_internal/warn-ignored-mui-props';

/**
 * ---------------------------------------------------------------------------------------------------------------------
 * | Popper wrapper - used by AutocompleteWithAnchor
 * ---------------------------------------------------------------------------------------------------------------------
 * Allows CSS customization using Portals (the popper is injected at the end of body).
 *
 * Group B: positioned by Vanguard's own Popper (popper.js-identical placement, plan §27/§28). MUI out (2026-11-29):
 * shapes the own core does not model (slots, component, custom popper.js modifiers, function-valued options,
 * non-viewport boundaries; 0 real uses) are ignored with a dev warning.
 */
export const PopoverPopper = (props: PopperProps) => {
  const { className, ...restProps } = props;
  const merged = `vanguard-popover ${className || ''}`.trim();
  const isSupported = (shape: { modifiers?: unknown; popperOptions?: unknown }) =>
    resolvePopperOptions({
      placement: restProps.placement,
      modifiers: shape.modifiers as never,
      popperOptions: shape.popperOptions as never,
      disablePortal: restProps.disablePortal,
    }).supported;
  const {
    ownerState: _ownerState,
    slots,
    component,
    ...ownProps
  } = restProps as PopperProps & {
    ownerState?: unknown;
    component?: unknown;
  };
  const ignored = [
    ...(slots !== undefined ? ['slots'] : []),
    ...(component !== undefined ? ['component'] : []),
    ...(ownProps.modifiers !== undefined && !isSupported({ modifiers: ownProps.modifiers }) ? ['modifiers'] : []),
    ...(ownProps.popperOptions !== undefined && !isSupported({ popperOptions: ownProps.popperOptions })
      ? ['popperOptions']
      : []),
  ];
  warnIgnoredMuiProps('PopoverPopper', ignored);
  if (ignored.includes('modifiers')) delete ownProps.modifiers;
  if (ignored.includes('popperOptions')) delete ownProps.popperOptions;
  return <OwnPopper {...(ownProps as unknown as OwnPopperProps)} className={merged} />;
};
