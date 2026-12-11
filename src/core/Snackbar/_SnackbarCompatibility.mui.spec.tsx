import '@testing-library/jest-dom/vitest';

import { Grow, GrowProps } from '@mui/material';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import React from 'react';
import { beforeAll, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '../../../test-utils/test-utils';
import { preloadMuiFallbacks } from '../_internal/lazy-fallback';
import { resetIgnoredMuiPropWarnings } from '../_internal/warn-ignored-mui-props';
import { AppBar } from '../AppBar/AppBar';
import { Autocomplete } from '../Autocomplete/Autocomplete';
import { Snackbar } from './Snackbar';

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

const TransitionHarness107 = React.forwardRef<unknown, GrowProps>((props, ref) => {
  const { observed } = React.useContext(TransitionObserverContext);

  observed(props);
  return <Grow {...props} ref={ref} />;
});

const ThemedHarness76 = React.forwardRef<unknown, GrowProps>((props, ref) => {
  const { themed } = React.useContext(TransitionObserverContext);

  themed();
  return <Grow {...props} ref={ref} />;
});

const LocalHarness80 = React.forwardRef<unknown, GrowProps>((props, ref) => {
  const { local } = React.useContext(TransitionObserverContext);

  local();
  return <Grow {...props} ref={ref} />;
});

// MUI out (2026-11-29): theme `defaultProps` no longer reach Vanguard components (no MUI/emotion theme context is
// shipped; a consumer theme never reached the bundled MUI in the published package). Explicit props still apply.
test('AppBar ignores a themed sx default; the explicit consumer prop still applies', () => {
  const theme = createTheme({ components: { MuiAppBar: { defaultProps: { sx: { display: 'none' } } } } });
  render(
    <ThemeProvider theme={theme}>
      <AppBar>Title</AppBar>
    </ThemeProvider>,
  );
  expect(screen.getByText('Title')).toBeVisible();
});

test('Autocomplete ignores a themed input callback; the explicit callback still runs', () => {
  const themed = vi.fn();
  const local = vi.fn();
  const theme = createTheme({ components: { MuiAutocomplete: { defaultProps: { onInputChange: themed } } } });
  render(
    <ThemeProvider theme={theme}>
      <Autocomplete label="Fruit" options={['apple']} onInputChange={local} />
    </ThemeProvider>,
  );
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'ap' } });
  expect(local).toHaveBeenCalledWith(expect.anything(), 'ap', 'input');
  expect(themed).not.toHaveBeenCalled();
});

test('Snackbar ignores a themed close callback; the explicit callback still runs', () => {
  const themed = vi.fn();
  const local = vi.fn();
  const theme = createTheme({ components: { MuiSnackbar: { defaultProps: { onClose: themed } } } });
  render(
    <ThemeProvider theme={theme}>
      <Snackbar open message="Hello" onOpenChange={local} />
    </ThemeProvider>,
  );
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(local).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'escape-key', event: expect.any(KeyboardEvent) }));
  expect(themed).not.toHaveBeenCalled();
});

// MUI out (2026-11-29): replaces 'Snackbar preserves themed transition selection and explicit slot precedence' (MUI route).
test('[MUI out] Snackbar ignores themed and explicit slots with one dev warning; the default transition runs', () => {
  resetIgnoredMuiPropWarnings();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const themed = vi.fn();
  const local = vi.fn();
  const Themed = ThemedHarness76;
  const Local = LocalHarness80;
  const transitionObservers = { themed, local };
  const theme = createTheme({ components: { MuiSnackbar: { defaultProps: { slots: { transition: Themed } } } } });
  const { rerender } = render(
    <TransitionObserverContext.Provider value={transitionObservers}>
      {
        <ThemeProvider theme={theme}>
          <Snackbar open message="Hello" />
        </ThemeProvider>
      }
    </TransitionObserverContext.Provider>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('Hello');
  rerender(
    <TransitionObserverContext.Provider value={transitionObservers}>
      {
        <ThemeProvider theme={theme}>
          <Snackbar open message="Hello" slots={{ transition: Local }} />
        </ThemeProvider>
      }
    </TransitionObserverContext.Provider>,
  );
  expect(themed).not.toHaveBeenCalled();
  expect(local).not.toHaveBeenCalled();
  expect(
    warn.mock.calls.filter(([m]) =>
      /^Vanguard Snackbar: ignored MUI-only prop\(s\) (.*, )?slots(,|\.)/.test(String(m)),
    ),
  ).toHaveLength(1);
  warn.mockRestore();
});

// MUI out (2026-11-29): replaces 'Snackbar explicit object/function transition props win and exit still unmounts' (MUI route).
for (const functional of [false, true]) {
  test(`[MUI out] Snackbar ignores TransitionProps and ${functional ? 'function' : 'object'} slotProps.transition with dev warnings; TransitionComponent still enters and exit still unmounts`, async () => {
    resetIgnoredMuiPropWarnings();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const observed = vi.fn();
    const legacyEntered = vi.fn();
    const entered = vi.fn();
    const exited = vi.fn();
    const Transition = TransitionHarness107;
    const transitionObservers = { observed };
    const explicit = { timeout: 0, style: { color: 'rgb(4, 5, 6)' }, onEntered: entered, onExited: exited };
    const props = {
      message: 'Hello',
      TransitionComponent: Transition,
      TransitionProps: { timeout: 1000, style: { color: 'red' }, onEntered: legacyEntered },
      slotProps: { transition: functional ? () => explicit : explicit },
    };
    const { rerender } = render(
      <TransitionObserverContext.Provider value={transitionObservers}>
        {<Snackbar {...props} open />}
      </TransitionObserverContext.Provider>,
    );
    expect(observed).toHaveBeenCalled();
    expect(observed.mock.lastCall?.[0].style).not.toEqual(explicit.style);
    rerender(
      <TransitionObserverContext.Provider value={transitionObservers}>
        {<Snackbar {...props} open={false} />}
      </TransitionObserverContext.Provider>,
    );
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(entered).not.toHaveBeenCalled();
    expect(exited).not.toHaveBeenCalled();
    expect(legacyEntered).not.toHaveBeenCalled();
    for (const prop of ['TransitionProps', 'slotProps'])
      expect(
        warn.mock.calls.filter(([m]) =>
          new RegExp(`^Vanguard Snackbar: ignored MUI-only prop\\(s\\) (.*, )?${prop}(,|\\.)`).test(String(m)),
        ),
      ).toHaveLength(1);
    warn.mockRestore();
  });
}
