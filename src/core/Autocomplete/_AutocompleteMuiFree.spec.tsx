import { render } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

// MUI removal (owner decision 2026-11-29): no Autocomplete shape loads MUI, eagerly or lazily.
vi.mock('@mui/material', () => {
  throw new Error('@mui/material imported by the Autocomplete graph');
});

import { Autocomplete } from './Autocomplete';

const OPTIONS = [{ key: 0, value: 'apple', title: 'Apple' }];
const Paper = (p: Record<string, unknown>) => <div {...p} />;

describe('Autocomplete without MUI', () => {
  it.each([
    ['plain', {}],
    ['slots', { slots: { listbox: 'div' } }],
    ['renderGroup', { renderGroup: () => null }],
    ['PaperComponent', { PaperComponent: Paper }],
  ])('%s renders the own Autocomplete', (_name, props) => {
    const view = render(<Autocomplete id="ac" options={OPTIONS} optionKey="title" {...(props as object)} />);
    expect(view.container.querySelector('.MuiAutocomplete-root')?.hasAttribute('data-vg-core')).toBe(true);
    view.unmount();
  });
});
