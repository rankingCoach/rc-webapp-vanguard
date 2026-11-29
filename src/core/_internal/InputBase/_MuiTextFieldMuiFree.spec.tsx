import { render } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// MUI removal (owner decision 2026-11-29): the text field never loads MUI. Any @mui/material import from the
// MuiTextField module graph fails this file at import time.
vi.mock('@mui/material', () => {
  throw new Error('@mui/material imported by the MuiTextField graph');
});

import { resetIgnoredMuiPropWarnings } from '../warn-ignored-mui-props';
import { MuiTextField } from './MuiTextField';

const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
afterEach(() => {
  warn.mockClear();
  resetIgnoredMuiPropWarnings();
});

const ownRoot = (container: HTMLElement) => container.querySelector('.MuiTextField-root, .MuiFormControl-root');

describe('MuiTextField without MUI: MUI-only props are ignored with a dev warning (0 real uses)', () => {
  const cases: [string, Record<string, unknown>, string][] = [
    ['filled variant', { variant: 'filled' }, 'variant'],
    ['standard variant', { variant: 'standard' }, 'variant'],
    ['root classes', { classes: { root: 'x' } }, 'classes'],
    ['MUI root slot', { slots: { root: 'section' } }, 'slots.root'],
    ['slotProps.root', { slotProps: { root: { id: 'r' } } }, 'slotProps.root'],
    ['InputProps.sx', { InputProps: { sx: { color: 'red' } } }, 'InputProps.sx'],
    ['InputProps.classes', { InputProps: { classes: { root: 'y' } } }, 'InputProps.classes'],
  ];
  it.each(cases)('%s renders the own outlined field and warns', (_name, props, key) => {
    const { container } = render(<MuiTextField id="t" label="L" {...(props as object)} />);
    const root = ownRoot(container);
    expect(root?.hasAttribute('data-vg-core')).toBe(true);
    expect(container.querySelector('fieldset')).not.toBeNull();
    expect(container.querySelector('input')).not.toBeNull();
    expect(warn.mock.calls.some(([message]) => String(message).includes(key))).toBe(true);
  });

  it('function slotProps.input is resolved once (no owner state) on the own field and warns', () => {
    const { container } = render(
      <MuiTextField id="f" label="L" slotProps={{ input: () => ({ className: 'fn-input' }) }} />,
    );
    expect(ownRoot(container)?.hasAttribute('data-vg-core')).toBe(true);
    expect(container.querySelector('.fn-input')).not.toBeNull();
    expect(warn.mock.calls.some(([message]) => String(message).includes('slotProps.input'))).toBe(true);
  });

  it('a native select renders the own select and warns', () => {
    const { container } = render(
      <MuiTextField id="s" label="L" select SelectProps={{ native: true }} value="a">
        <option value="a">A</option>
      </MuiTextField>,
    );
    expect(ownRoot(container)?.hasAttribute('data-vg-core')).toBe(true);
    expect(warn.mock.calls.some(([message]) => String(message).includes('SelectProps.native'))).toBe(true);
  });

  it('modelled props stay silent', () => {
    render(<MuiTextField id="m" label="L" variant="outlined" inputProps={{ maxLength: 3 }} />);
    expect(warn).not.toHaveBeenCalled();
  });
});
