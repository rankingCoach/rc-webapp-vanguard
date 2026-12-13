import '@testing-library/jest-dom/vitest';

import { render, screen } from '@test-utils/test-utils';
import { act, waitFor } from '@testing-library/react';
import React from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';

import { VanguardThemeProvider } from '../VanguardThemeProvider/VanguardThemeProvider';

import { Breadcrumbs } from './Breadcrumbs';

describe('Breadcrumbs', () => {
  test('renders a breadcrumb navigation with the custom separator between entries', () => {
    render(
      <Breadcrumbs separator="→" className="custom">
        <a href="/home">Home</a>
        <span>Admin</span>
        <span>Users</span>
      </Breadcrumbs>,
    );
    const nav = screen.getByTestId('breadcrumbs');
    expect(nav.tagName).toBe('NAV');
    expect(nav).toHaveAttribute('aria-label', 'breadcrumb');
    expect(nav).toHaveClass('custom');
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getAllByText('→')).toHaveLength(2);
  });

  test('maxItems collapses the middle entries', () => {
    render(
      <Breadcrumbs maxItems={2} testId="bc">
        <span>One</span>
        <span>Two</span>
        <span>Three</span>
      </Breadcrumbs>,
    );
    expect(screen.queryByText('Two')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Show path')).toBeInTheDocument();
  });
});


describe('default separator and hydration', () => {
  const trail = (
    <Breadcrumbs>
      <a href="/home">Home</a>
      <span aria-current="page">Settings</span>
    </Breadcrumbs>
  );
  const firstSeparator = (root: ParentNode) => root.querySelector('[data-slot=breadcrumbs-separator]');

  test('hydrates the server slash and adopts the host default separator after mount', async () => {
    const attribute = 'data-design-language';
    const previousLook = document.body.getAttribute(attribute);
    const container = document.createElement('div');
    const onRecoverableError = vi.fn();
    const log = vi.spyOn(console, 'error');
    let root: ReturnType<typeof hydrateRoot> | undefined;
    document.body.setAttribute(attribute, 'default');
    try {
      container.innerHTML = renderToString(trail);
      expect(firstSeparator(container)).toHaveTextContent('/');
      expect(firstSeparator(container)?.querySelector('svg')).toBeNull();
      document.body.append(container);
      await act(async () => { root = hydrateRoot(container, trail, { onRecoverableError }); });
      await waitFor(() => expect(firstSeparator(container)).toHaveAttribute('data-vg-breadcrumb-separator', 'chevron'));
      expect(firstSeparator(container)).toHaveAttribute('aria-hidden', 'true');
      expect(firstSeparator(container)?.querySelector('svg')).toHaveAttribute('focusable', 'false');
      await act(async () => { document.body.setAttribute(attribute, ''); });
      expect(firstSeparator(container)).toHaveTextContent('/');
      expect(firstSeparator(container)?.querySelector('svg')).toBeNull();
      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(log).not.toHaveBeenCalled();
    } finally {
      await act(async () => root?.unmount());
      if (previousLook === null) document.body.removeAttribute(attribute);
      else document.body.setAttribute(attribute, previousLook);
      container.remove();
      log.mockRestore();
    }
  });

  test.each([
    ['classic', 'chevron'],
    ['default', 'slash'],
  ] as const)('hydrates the %s preset with the explicit %s override', async (preset, mode) => {
    const view = (
      <VanguardThemeProvider config={{ preset, behaviour: { 'breadcrumbs.separator': mode } }}>
        {trail}
      </VanguardThemeProvider>
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(view);
    const assertSeparator = () => {
      const separator = firstSeparator(container);
      if (mode === 'chevron') expect(separator).toHaveAttribute('data-vg-breadcrumb-separator', 'chevron');
      else expect(separator).toHaveTextContent('/');
    };
    assertSeparator();
    document.body.append(container);
    const onRecoverableError = vi.fn();
    const previousLook = document.body.getAttribute('data-design-language');
    let root: ReturnType<typeof hydrateRoot> | undefined;
    try {
      await act(async () => { root = hydrateRoot(container, view, { onRecoverableError }); });
      assertSeparator();
      expect(onRecoverableError).not.toHaveBeenCalled();
    } finally {
      await act(async () => root?.unmount());
      if (previousLook === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previousLook);
      container.remove();
    }
  });

  test('renders the configured default chevron on the server', () => {
    const container = document.createElement('div');
    container.innerHTML = renderToString(<VanguardThemeProvider config={{ preset: 'default' }}>{trail}</VanguardThemeProvider>);
    const separator = firstSeparator(container);
    expect(separator).toHaveAttribute('data-vg-breadcrumb-separator', 'chevron');
    expect(separator).toHaveAttribute('aria-hidden', 'true');
    expect(separator?.querySelector('svg')).toHaveAttribute('focusable', 'false');
  });
});
