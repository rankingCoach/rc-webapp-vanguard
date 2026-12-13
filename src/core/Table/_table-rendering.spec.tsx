import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { VanguardThemeProvider } from '../VanguardThemeProvider/VanguardThemeProvider';
import { resolveVanguardConfig } from '../../vanguard-config/vanguard-config';
import { useTableRendering } from './table-rendering';

const attribute = 'data-design-language';
const Probe = () => {
  const mode = useTableRendering();
  return <div data-testid="table-mode" data-vg-table-rendering={mode === 'modern' ? mode : undefined}>{mode}</div>;
};

afterEach(() => {
  cleanup();
  document.body.removeAttribute(attribute);
});

it.each([
  ['classic', 'legacy'],
  ['designLanguage', 'legacy'],
  ['default', 'modern'],
] as const)('resolves %s to %s', (preset, mode) => {
  expect(resolveVanguardConfig({ preset }).behaviour['table.rendering']).toBe(mode);
});

it('applies explicit overrides without changing the page look', async () => {
  const { rerender } = render(
    <VanguardThemeProvider config={{ preset: 'classic', behaviour: { 'table.rendering': 'modern' } }}><Probe /></VanguardThemeProvider>,
  );
  expect(screen.getByTestId('table-mode')).toHaveAttribute('data-vg-table-rendering', 'modern');
  expect(document.body).not.toHaveAttribute(attribute);

  rerender(
    <VanguardThemeProvider config={{ preset: 'default', behaviour: { 'table.rendering': 'legacy' } }}><Probe /></VanguardThemeProvider>,
  );
  expect(screen.getByTestId('table-mode')).toHaveTextContent('legacy');
  expect(screen.getByTestId('table-mode')).not.toHaveAttribute('data-vg-table-rendering');
  expect(document.body).toHaveAttribute(attribute, 'default');
});

it('uses a deterministic no-config server snapshot and follows the host after hydration', async () => {
  document.body.setAttribute(attribute, 'default');
  const container = document.createElement('div');
  container.innerHTML = renderToString(<Probe />);
  expect(container.firstElementChild).toHaveTextContent('legacy');
  expect(container.firstElementChild).not.toHaveAttribute('data-vg-table-rendering');
  document.body.append(container);
  const onRecoverableError = vi.fn();
  const log = vi.spyOn(console, 'error');
  let root: ReturnType<typeof hydrateRoot> | undefined;
  try {
    await act(async () => { root = hydrateRoot(container, <Probe />, { onRecoverableError }); });
    await waitFor(() => expect(container.firstElementChild).toHaveAttribute('data-vg-table-rendering', 'modern'));
    await act(async () => { document.body.setAttribute(attribute, ''); });
    expect(container.firstElementChild).toHaveTextContent('legacy');
    expect(container.firstElementChild).not.toHaveAttribute('data-vg-table-rendering');
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  } finally {
    await act(async () => root?.unmount());
    container.remove();
    log.mockRestore();
  }
});
