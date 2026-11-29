import '@testing-library/jest-dom/vitest';

import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../../../test-utils/test-utils';
import { resetIgnoredMuiPropWarnings } from '../../_internal/warn-ignored-mui-props';
import { PopoverPopper } from './PopoverPopper';

/**
 * MUI out (owner decision 2026-11-29, rule decided-by-watchdog): PopoverPopper (internal, not exported) has no MUI
 * route any more. Its only caller (AutocompleteWithAnchor: className, style, open, anchorEl, children) is own-modelled;
 * rc-wordpress's 4 Popover sites use the Tooltip-based Popover, not PopoverPopper. MUI-only shapes (slots, component,
 * popper.js modifiers/popperOptions the own Popper does not model) are ignored with one dev warning.
 */
const IGNORED: Record<string, unknown> = {
  slots: { root: 'section' },
  component: 'section',
  modifiers: [{ name: 'customModifier', enabled: true, phase: 'main', fn: () => {} }],
  // A function-valued modifier option (popper.js offset callback) is outside what the own Popper models.
  popperOptions: { modifiers: [{ name: 'offset', options: { offset: () => [0, 8] } }] },
};

let warn: ReturnType<typeof vi.spyOn>;
let anchor: HTMLElement;
beforeEach(() => {
  resetIgnoredMuiPropWarnings();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  anchor = document.createElement('button');
  document.body.appendChild(anchor);
});
afterEach(() => {
  warn.mockRestore();
  anchor.remove();
});

const warnedFor = (prop: string) =>
  warn.mock.calls.filter(([m]) =>
    new RegExp(`^Vanguard PopoverPopper: ignored MUI-only prop\\(s\\) (.*, )?${prop}(,|\\.)`).test(String(m)),
  ).length;

describe('PopoverPopper without MUI', () => {
  it('the MUI fallback module is gone', () => {
    expect(Object.keys(import.meta.glob('./MuiPopperFallback.tsx'))).toEqual([]);
  });

  for (const [name, value] of Object.entries(IGNORED)) {
    it(`${name}: renders the own popper synchronously and warns once naming the prop`, () => {
      const props = { open: true, anchorEl: anchor, [name]: value } as React.ComponentProps<typeof PopoverPopper>;
      const { rerender } = render(<PopoverPopper {...props}>{'Content'}</PopoverPopper>);
      rerender(<PopoverPopper {...props}>{'Content'}</PopoverPopper>);
      const popper = document.querySelector('.vanguard-popover');
      expect(popper?.getAttribute('data-slot')).toBe('popper');
      expect(popper?.tagName).toBe('DIV');
      expect(popper).toHaveTextContent('Content');
      expect(warnedFor(name)).toBe(1);
    });
  }

  it('the AutocompleteWithAnchor shape is own-modelled with no warning', () => {
    render(
      <PopoverPopper className="x" style={{ width: 10, zIndex: 3 }} open anchorEl={anchor}>
        {'Content'}
      </PopoverPopper>,
    );
    expect(document.querySelector('.vanguard-popover')?.getAttribute('data-slot')).toBe('popper');
    expect(warn).not.toHaveBeenCalled();
  });
});
