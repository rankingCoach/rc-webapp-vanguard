import '@testing-library/jest-dom/vitest';
// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import React from 'react';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { WebsitePreview } from './WebsitePreview';

// WebsitePreview is provider-free (no Redux/router), so the plain RTL render is enough — it
// doesn't need the @test-utils store wrapper other components do.
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe('WebsitePreview', () => {
  beforeAll(() => {
    // jsdom has no ResizeObserver; useResponsiveScreenSize instantiates one on mount.
    vi.stubGlobal('ResizeObserver', ResizeObserverMock);
  });

  test("does not re-report the selection when only the host's callback identity changes", () => {
    const first = vi.fn();
    const { rerender } = render(<WebsitePreview editorUrl="https://example.com/?editor=1" onSelectionChange={first} />);
    // The mount reports the initial (null) selection once.
    expect(first).toHaveBeenCalledTimes(1);
    const second = vi.fn();
    rerender(<WebsitePreview editorUrl="https://example.com/?editor=1" onSelectionChange={second} />);
    // A new handler (a host re-rendered after clearing its chips) must NOT be called with the unchanged selection.
    expect(second).not.toHaveBeenCalled();
    expect(first).toHaveBeenCalledTimes(1);
  });

  test('frames the given editorUrl', () => {
    render(<WebsitePreview editorUrl="https://example.com/?editor=1" />);
    expect(screen.getByTitle('Website preview')).toBeInTheDocument();
  });

  test('offers the inline edit-mode toggle when there is a url (the chat-drawer case)', () => {
    render(<WebsitePreview editorUrl="https://example.com/?editor=1" />);
    // The built-in control surface includes the "Selection mode" switch (an <input type=checkbox>).
    expect(screen.getByRole('checkbox')).toBeInTheDocument();
  });

  test('suppresses the inline toggle when a `controls` render-prop owns the surface (the page case)', () => {
    render(<WebsitePreview editorUrl="https://example.com/?editor=1" controls={() => null} />);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  test('renders the empty state (no controls) when there is no url', () => {
    render(<WebsitePreview />);
    expect(screen.getByText('No website to preview yet.')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });
});
