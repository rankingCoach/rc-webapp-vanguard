import { render, screen } from '@testing-library/react';
import React, { createRef } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';

// MUI removal (owner decision 2026-11-29): FormControl is an own minimal port (0 uses in rc-webapp and rc-wordpress);
// export and props are unchanged. Any @mui/material import from its graph fails this file.
vi.mock('@mui/material', () => {
  throw new Error('@mui/material imported by the FormControl graph');
});

import { useOwnFormControl } from '../../primitives/react/TextField/form-control-context';
import { resetIgnoredMuiPropWarnings } from '../_internal/warn-ignored-mui-props';
import { FormControl } from './FormControl';

const seen: unknown[] = [];
const Probe = () => {
  seen.push(useOwnFormControl());
  return null;
};

const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
afterEach(() => {
  warn.mockClear();
  resetIgnoredMuiPropWarnings();
  seen.length = 0;
});

describe('FormControl (own core)', () => {
  test('renders an own MuiFormControl-root inside the FormControl-container, with className and data attributes', () => {
    const { container } = render(
      <FormControl data-testid="fc" className="custom">
        <span>child</span>
      </FormControl>,
    );
    const outer = container.firstElementChild as HTMLElement;
    expect(outer.className).toBe('FormControl-container');
    const root = screen.getByTestId('fc');
    expect(root.parentElement).toBe(outer);
    expect(root.tagName).toBe('DIV');
    expect(root.classList.contains('MuiFormControl-root')).toBe(true);
    expect(root.classList.contains('custom')).toBe(true);
    expect(root.hasAttribute('data-vg-core')).toBe(true);
    expect(root.textContent).toBe('child');
  });

  test('component and ref reach the root', () => {
    const ref = createRef<HTMLFieldSetElement>();
    render(<FormControl data-testid="fc" component="fieldset" ref={ref as never} />);
    expect(screen.getByTestId('fc').tagName).toBe('FIELDSET');
    expect(ref.current).toBe(screen.getByTestId('fc'));
  });

  test('fullWidth and margin are root classes; size and hiddenLabel reach own children through the own context', () => {
    render(
      <FormControl data-testid="fc" fullWidth margin="dense" size="small" hiddenLabel>
        <Probe />
      </FormControl>,
    );
    const root = screen.getByTestId('fc');
    expect(root.classList.contains('MuiFormControl-fullWidth')).toBe(true);
    expect(root.classList.contains('MuiFormControl-marginDense')).toBe(true);
    expect(seen.at(-1)).toEqual({ variant: 'outlined', size: 'small', hiddenLabel: true });
  });

  test('defaults: medium, outlined, no margin class', () => {
    render(
      <FormControl data-testid="fc">
        <Probe />
      </FormControl>,
    );
    expect(seen.at(-1)).toEqual({ variant: 'outlined', size: 'medium', hiddenLabel: false });
    expect(screen.getByTestId('fc').className).toBe('MuiFormControl-root');
    expect(warn).not.toHaveBeenCalled();
  });

  test('MUI-only state props are ignored with one dev warning', () => {
    render(<FormControl data-testid="fc" disabled error required focused color="secondary" variant="filled" />);
    const message = String(warn.mock.calls[0]?.[0]);
    for (const prop of ['disabled', 'error', 'required', 'focused', 'color', 'variant']) {
      expect(message).toContain(prop);
    }
    expect(screen.getByTestId('fc').hasAttribute('disabled')).toBe(false);
  });
});
