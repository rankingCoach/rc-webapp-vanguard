import './FormControl.scss';
import '../../primitives/react/TextField/TextField.scss';

import type { FormControlProps } from '@mui/material';
import React, { useMemo } from 'react';
import { cx } from '../../primitives/react/class-names';
import { OwnFormControlContext, OwnFormControlState } from '../../primitives/react/TextField/form-control-context';
import { warnIgnoredMuiProps } from '../_internal/warn-ignored-mui-props';
import { ComponentContainer } from '../ComponentContainer/ComponentContainer';

type Props = {} & FormControlProps;

/** Props MUI FormControl only handed to MUI children through its context; no own child reads them. */
const MUI_ONLY = ['disabled', 'error', 'required', 'focused', 'color', 'classes', 'sx'] as const;

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/**
 * Own minimal FormControl (MUI removal, owner decision 2026-11-29; 0 uses in rc-webapp and rc-wordpress). Same export
 * and props: the `MuiFormControl-root` element with MUI's root classes (margin, fullWidth), `component` and `ref`, and
 * the own form-control context (size, hiddenLabel) for own-core children. MUI-only state props warn once and have no
 * effect.
 */
export const FormControl = (props: Props) => {
  const {
    children,
    className,
    component: Component = 'div',
    fullWidth = false,
    hiddenLabel = false,
    margin = 'none',
    size = 'medium',
    variant,
    ...rest
  } = props as Props & { component?: React.ElementType; ref?: React.Ref<HTMLElement> };
  const ignored: string[] = MUI_ONLY.filter((key) => (rest as Record<string, unknown>)[key] !== undefined);
  if (variant !== undefined && variant !== 'outlined') ignored.push('variant');
  warnIgnoredMuiProps('FormControl', ignored);
  const rootProps = { ...(rest as Record<string, unknown>) };
  for (const key of MUI_ONLY) delete rootProps[key];
  const state = useMemo<OwnFormControlState>(
    () => ({ variant: 'outlined', size: size === 'small' ? 'small' : 'medium', hiddenLabel }),
    [size, hiddenLabel],
  );

  return (
    <ComponentContainer className={'FormControl-container'}>
      <OwnFormControlContext.Provider value={state}>
        <Component
          {...rootProps}
          className={cx(
            'MuiFormControl-root',
            margin !== 'none' ? `MuiFormControl-margin${capitalize(margin)}` : '',
            fullWidth ? 'MuiFormControl-fullWidth' : '',
            className ?? '',
          )}
          data-vg-core=""
        >
          {children}
        </Component>
      </OwnFormControlContext.Provider>
    </ComponentContainer>
  );
};
