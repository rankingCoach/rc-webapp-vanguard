/**
 * FormControl contract after the MUI removal (owner decision 2026-11-29): an own MuiFormControl-root with MUI's
 * root classes and props; MUI's form-control context is no longer provided, so MUI children do not read its state.
 */
import { FormHelperText, InputLabel, OutlinedInput, useFormControl } from '@mui/material';
import React, { createRef } from 'react';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { render, screen } from '../../../test-utils/test-utils';
import { preloadMuiFallbacks } from '../_internal/lazy-fallback';
import { resetIgnoredMuiPropWarnings } from '../_internal/warn-ignored-mui-props';
import { FormControl } from './FormControl';

// Renders MUI fallback routes on purpose (plan §36.5 allow-list): load them before the cases run.
beforeAll(() => preloadMuiFallbacks());

const ProbeHarness63 = ({ seen }: { seen: Array<Record<string, unknown> | undefined> }) => {
  const ctx = useFormControl();
  seen.push(ctx && { fullWidth: ctx.fullWidth, size: ctx.size, variant: ctx.variant });
  return null;
};

const ProbeHarness82 = ({ seen }: { seen: Array<Record<string, unknown> | undefined> }) => {
  const ctx = useFormControl();
  seen.push(ctx && { fullWidth: ctx.fullWidth, size: ctx.size, variant: ctx.variant });
  return null;
};

describe('FormControl', () => {
  test('wraps MUI FormControl in a FormControl-container div', () => {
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
  });

  test('component prop changes the root element (fieldset)', () => {
    render(<FormControl data-testid="fc" component="fieldset" />);
    expect(screen.getByTestId('fc').tagName).toBe('FIELDSET');
  });

  test('ref is forwarded to the MUI root element', () => {
    const ref = createRef<HTMLDivElement>();
    render(<FormControl ref={ref} data-testid="fc" />);
    expect(ref.current).toBe(screen.getByTestId('fc'));
  });

  // MUI removal (owner decision 2026-11-29): FormControl no longer provides MUI's form-control context, so MUI children
  // do not receive its state (0 uses in rc-webapp and rc-wordpress). The props are ignored with a dev warning.
  test('disabled / error / required no longer reach MUI children; the props are ignored with a dev warning', () => {
    resetIgnoredMuiPropWarnings();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(
      <FormControl disabled error required>
        <InputLabel htmlFor="fc-in">Name</InputLabel>
        <OutlinedInput id="fc-in" label="Name" />
        <FormHelperText data-testid="helper">Help</FormHelperText>
      </FormControl>,
    );
    const input = screen.getByLabelText(/Name/) as HTMLInputElement;
    expect(input.disabled).toBe(false);
    expect(input.required).toBe(false);
    expect(screen.getByTestId('helper').classList.contains('Mui-error')).toBe(false);
    expect(warn.mock.calls.some(([m]) => /disabled, error, required/.test(String(m)))).toBe(true);
    warn.mockRestore();
  });

  test('fullWidth / margin stay root geometry; MUI children see no MUI form-control context', () => {
    const seen: Array<Record<string, unknown> | undefined> = [];
    const Probe = ProbeHarness63;
    render(
      <FormControl fullWidth size="small" margin="dense" data-testid="fc">
        <Probe seen={seen} />
      </FormControl>,
    );
    expect(seen.at(-1)).toBeUndefined();
    const root = screen.getByTestId('fc');
    expect(getComputedStyle(root).width).toBe('100%');
    expect(getComputedStyle(root).marginTop).toBe('8px');
  });

  test('defaults: no margin, not fullWidth; MUI children see no MUI form-control context', () => {
    const seen: Array<Record<string, unknown> | undefined> = [];
    const Probe = ProbeHarness82;
    render(
      <FormControl data-testid="fc">
        <Probe seen={seen} />
      </FormControl>,
    );
    expect(seen.at(-1)).toBeUndefined();
    expect(getComputedStyle(screen.getByTestId('fc')).marginTop).toBe('0px');
  });

  test('focused is ignored with a dev warning (no MUI context for the label)', () => {
    resetIgnoredMuiPropWarnings();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(
      <FormControl focused>
        <InputLabel>Lbl</InputLabel>
        <OutlinedInput />
      </FormControl>,
    );
    const label = document.querySelector('label') as HTMLElement;
    expect(label.classList.contains('Mui-focused')).toBe(false);
    expect(warn.mock.calls.some(([m]) => String(m).includes('focused'))).toBe(true);
    warn.mockRestore();
  });

  test('without props renders an empty MUI FormControl', () => {
    const { container } = render(<FormControl />);
    const root = container.querySelector('.MuiFormControl-root') as HTMLElement;
    expect(root.children).toHaveLength(0);
  });
});
