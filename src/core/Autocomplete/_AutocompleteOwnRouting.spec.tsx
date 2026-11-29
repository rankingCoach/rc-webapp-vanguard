import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../../../test-utils/test-utils';
import { resetIgnoredMuiPropWarnings } from '../_internal/warn-ignored-mui-props';
import { Autocomplete } from './Autocomplete';

/**
 * MUI removal (owner decision 2026-11-29): every Autocomplete renders on the own core. Slots, slot props, renderGroup
 * and the legacy component/slot aliases are modelled by the own primitive; `sx` is ignored with a dev warning.
 * rc-webapp and rc-wordpress pass none of these keys.
 */
const Plain = (p: Record<string, unknown>) => <div {...p} />;
const OPTIONS = [{ key: 0, value: 'apple', title: 'Apple' }];
const isOwn = (props: Record<string, unknown>) => {
  const view = render(<Autocomplete id="ac" testId="ac" options={OPTIONS} optionKey="title" {...props} />);
  const own = view.container.querySelector('.MuiAutocomplete-root')?.hasAttribute('data-vg-core') ?? false;
  view.unmount();
  return own;
};

describe('Autocomplete routing to the own core', () => {
  it('rc-webapp shapes render on the own core', () => {
    expect(isOwn({ label: 'L', placeholder: 'P', restrictToOptions: true, hideCaret: true, size: 'small' })).toBe(true);
    expect(isOwn({ multiple: true, value: [OPTIONS[0]], autoSelect: true, blurOnSelect: true })).toBe(true);
  });

  it.each([
    ['slotProps', { slotProps: { paper: { elevation: 8 } } }],
    ['componentsProps', { componentsProps: { paper: { square: true } } }],
    ['slots', { slots: { listbox: 'div' } }],
    ['sx', { sx: { width: 120 } }],
    ['ListboxProps', { ListboxProps: { style: { maxHeight: 100 } } }],
    ['PaperComponent', { PaperComponent: Plain }],
    ['PopperComponent', { PopperComponent: Plain }],
    ['ListboxComponent', { ListboxComponent: 'div' }],
    ['ChipProps', { ChipProps: { color: 'primary' } }],
    ['renderGroup', { renderGroup: () => null }],
  ])('%s renders on the own core (no MUI route since the MUI removal)', (_name, props) => {
    expect(isOwn(props as Record<string, unknown>)).toBe(true);
  });

  it('sx is ignored with a dev warning', () => {
    resetIgnoredMuiPropWarnings();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(isOwn({ sx: { width: 120 } })).toBe(true);
    expect(warn.mock.calls.some(([m]) => String(m).includes('sx'))).toBe(true);
    warn.mockRestore();
  });
});
