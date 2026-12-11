import { Snackbar } from '@vanguard/Snackbar/Snackbar';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { act, render, screen } from '../../../test-utils/test-utils';
import { resetIgnoredMuiPropWarnings } from '../_internal/warn-ignored-mui-props';

/**
 * MUI out (owner decision 2026-11-29, rule decided-by-watchdog): Snackbar has no MUI route any more. MUI-only props
 * (0 real uses in rc-webapp 3018e8d and origin/master; the WordPress bundle does not export Snackbar) stay in the types,
 * are ignored, and trigger one dev warning per prop. The own core renders as if they were absent.
 * Replaces the cases that drove the MUI fallback through the public Snackbar (listed in the B log). The MUI reference
 * (_Snackbar.mui-reference.tsx, with snackbar-slot-compat.ts) stays for the differential specs; it is test-only.
 */
const IGNORED: Record<string, unknown> = {
  slots: { transition: () => null },
  slotProps: { content: { className: 'from-slot-props' } },
  ContentProps: { className: 'from-content-props' },
  ClickAwayListenerProps: { mouseEvent: 'onMouseDown' },
  TransitionProps: { appear: false },
  componentsProps: { root: { className: 'from-components-props' } },
  classes: { root: 'from-classes' },
  sx: { color: 'red' },
};

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetIgnoredMuiPropWarnings();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
  vi.useRealTimers();
});

describe('Snackbar without MUI: MUI-only props are ignored with a dev warning', () => {
  it('the MUI fallback module is gone', () => {
    expect(Object.keys(import.meta.glob('./SnackbarMuiFallback.tsx'))).toEqual([]);
  });

  for (const [name, value] of Object.entries(IGNORED)) {
    it(`${name}: renders the own snackbar synchronously and warns once naming the prop`, () => {
      const props = { open: true, message: 'Saved', [name]: value } as React.ComponentProps<typeof Snackbar>;
      const { rerender } = render(<Snackbar {...props} />);
      expect(screen.getByRole('alert').textContent).toContain('Saved');
      // The own core keeps the MUI class names for consumer CSS; its marker is data-vg-core.
      expect(document.querySelector('[data-slot="snackbar"]')?.hasAttribute('data-vg-core')).toBe(true);
      for (const cls of ['from-slot-props', 'from-content-props', 'from-components-props', 'from-classes'])
        expect(document.getElementsByClassName(cls)).toHaveLength(0);
      rerender(<Snackbar {...props} />);
      const calls = warn.mock.calls.filter(([m]) => new RegExp(`^Vanguard Snackbar: ignored MUI-only prop\\(s\\) (.*, )?${name}(,|\\.)`).test(String(m)));
      expect(calls).toHaveLength(1);
      expect(String(calls[0][0])).toMatch(/Vanguard no longer ships MUI; these props have no effect\./);
    });
  }

  it('modelled behaviour still runs next to ignored props (auto-hide timeout reaches onOpenChange)', () => {
    vi.useFakeTimers();
    const onOpenChange = vi.fn();
    render(<Snackbar open message="Saved" autoHideDuration={500} onOpenChange={onOpenChange} {...(IGNORED as object)} />);
    act(() => vi.advanceTimersByTime(500));
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange.mock.calls[0]).toEqual([false, { reason: 'timeout', source: 'programmatic', event: undefined }]);
  });

  it('modelled props only: no warning', () => {
    render(<Snackbar open message="Saved" anchorOrigin={{ vertical: 'top', horizontal: 'right' }} data-testid="s" />);
    expect(warn).not.toHaveBeenCalled();
  });
});
