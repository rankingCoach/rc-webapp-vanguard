import '@testing-library/jest-dom/vitest';

import { Grow, GrowProps } from '@mui/material';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { beforeAll, expect, test, vi } from 'vitest';
import { preloadMuiFallbacks } from '../_internal/lazy-fallback';
import type { VanguardSnackbarProps } from '../_internal/mui-legacy-props';
import { resetIgnoredMuiPropWarnings } from '../_internal/warn-ignored-mui-props';
import { Snackbar } from './Snackbar';
import { snackbarSlotProps } from './snackbar-slot-compat';

// Renders MUI fallback routes on purpose (plan §36.5 allow-list): load them before the cases run.
beforeAll(() => preloadMuiFallbacks());

const TransitionObserverContext = React.createContext<
  Partial<
    Record<
      'observed' | 'themed' | 'local' | 'mounts' | 'mounted',
      ReturnType<typeof vi.fn<(...args: unknown[]) => unknown>>
    >
  >
>({});

const ThemedHarness76 = React.forwardRef<unknown, GrowProps>((props, forwarded) => {
  const { themed } = React.useContext(TransitionObserverContext);

  themed();
  return <Grow {...props} ref={forwarded} />;
});

const LocalHarness80 = React.forwardRef<unknown, GrowProps>((props, forwarded) => {
  const { local, mounted } = React.useContext(TransitionObserverContext);

  local();
  React.useEffect(() => {
    mounted();
  }, [mounted]);
  return <Grow {...props} ref={forwarded} />;
});

const TransitionHarness22 = React.forwardRef<unknown, GrowProps>((props, forwarded) => {
  const { mounts, observed } = React.useContext(TransitionObserverContext);

  React.useEffect(() => {
    mounts();
  }, [mounts]);
  observed(props);
  return <Grow {...props} ref={forwarded} />;
});

const warnings = (warn: ReturnType<typeof vi.spyOn>, prop: string) =>
  warn.mock.calls.filter(([m]) =>
    new RegExp(`^Vanguard Snackbar: ignored MUI-only prop\\(s\\) (.*, )?${prop}(,|\\.)`).test(String(m)),
  ).length;

// MUI out (2026-11-29): replaces 'legacy transition callbacks preserve <mode> slot precedence and stable state' (MUI route).
for (const mode of ['undefined', 'function', 'object'] as const) {
  test(`[MUI out] ${mode} slotProps.transition and TransitionProps are ignored with dev warnings; a themed TransitionComponent no longer applies and exit unmounts`, async () => {
    resetIgnoredMuiPropWarnings();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const enter = vi.fn();
    const entered = vi.fn();
    const exit = vi.fn();
    const exited = vi.fn();
    const explicit = vi.fn();
    const mounts = vi.fn();
    const observed = vi.fn();
    const ref = React.createRef<unknown>();
    const Transition = TransitionHarness22;
    const transitionObservers = { mounts, observed };
    const legacyThemeDefaults1: Partial<VanguardSnackbarProps> = {
      TransitionComponent: Transition,
      TransitionProps: { onEnter: enter, onEntered: entered, onExit: exit, onExited: exited },
    };
    const theme = createTheme({
      components: {
        MuiSnackbar: {
          defaultProps: legacyThemeDefaults1,
        },
      },
    });
    const transition =
      mode === 'undefined'
        ? undefined
        : mode === 'function'
          ? () => ({ onEntered: explicit })
          : { onEntered: explicit };
    const props = {
      message: 'Remaining',
      transitionDuration: 0,
      TransitionComponent: undefined,
      slotProps: { transition },
      TransitionProps: { ref, onEnter: enter, onEntered: entered, onExit: exit, onExited: exited },
    };
    const view = (open: boolean) => (
      <ThemeProvider theme={theme}>
        <Snackbar {...props} open={open} />
      </ThemeProvider>
    );
    const { rerender } = render(
      <TransitionObserverContext.Provider value={transitionObservers}>{view(true)}</TransitionObserverContext.Provider>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Remaining');
    rerender(
      <TransitionObserverContext.Provider value={transitionObservers}>{view(true)}</TransitionObserverContext.Provider>,
    );
    // Theme defaults no longer reach Vanguard components (no MUI theme context is shipped).
    expect(mounts).not.toHaveBeenCalled();
    rerender(
      <TransitionObserverContext.Provider value={transitionObservers}>
        {view(false)}
      </TransitionObserverContext.Provider>,
    );
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    for (const callback of [enter, entered, exit, exited, explicit]) expect(callback).not.toHaveBeenCalled();
    expect(warnings(warn, 'TransitionProps')).toBe(1);
    expect(warnings(warn, 'slotProps')).toBe(1);
    warn.mockRestore();
  });
}

// MUI out (2026-11-29): replaces 'local legacy component overrides theme without remount and retains transition ref'.
test('[MUI out] local TransitionComponent overrides the themed one without remount; TransitionProps and slots are ignored with dev warnings', async () => {
  resetIgnoredMuiPropWarnings();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const themed = vi.fn();
  const local = vi.fn();
  const mounted = vi.fn();
  const ref = React.createRef<unknown>();
  const Themed = ThemedHarness76;
  const Local = LocalHarness80;
  const transitionObservers = { themed, local, mounted };
  const legacyThemeDefaults2: Partial<VanguardSnackbarProps> = { TransitionComponent: Themed };
  const theme = createTheme({ components: { MuiSnackbar: { defaultProps: legacyThemeDefaults2 } } });
  const legacyTransitionProps = { ref, timeout: 0 };
  const view = (slots = {}) => (
    <ThemeProvider theme={theme}>
      <Snackbar
        open
        message="Local"
        TransitionComponent={Local}
        TransitionProps={legacyTransitionProps}
        slots={slots}
        transitionDuration={0}
      />
    </ThemeProvider>
  );
  const { rerender } = render(
    <TransitionObserverContext.Provider value={transitionObservers}>{view()}</TransitionObserverContext.Provider>,
  );
  rerender(
    <TransitionObserverContext.Provider value={transitionObservers}>{view()}</TransitionObserverContext.Provider>,
  );
  expect(mounted).toHaveBeenCalledTimes(1);
  expect(local).toHaveBeenCalled();
  expect(themed).not.toHaveBeenCalled();
  expect(ref.current).toBeNull();
  expect(warnings(warn, 'TransitionProps')).toBe(1);
  expect(warnings(warn, 'slots')).toBe(1);
  warn.mockRestore();
});

test('mapped props do not forward the legacy transition component', () => {
  const component = React.forwardRef<unknown, GrowProps>((props, ref) => <Grow {...props} ref={ref} />);
  expect(snackbarSlotProps({ TransitionComponent: component })).not.toHaveProperty('TransitionComponent');
});
