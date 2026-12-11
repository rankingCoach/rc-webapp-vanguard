import { render, renderHook } from '@testing-library/react';
import type React from 'react';
import { describe, expect, it } from 'vitest';
import { DiffMethod, useGetTextDifferences } from './use-get-text-differences';

const HIGHLIGHT = 'rgb(255, 0, 0)';

const renderDiff = (...args: Parameters<ReturnType<typeof useGetTextDifferences>>) => {
  const { result } = renderHook(() => useGetTextDifferences());
  return render(<>{result.current(...args) as React.ReactNode}</>).container;
};

const highlightSpans = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('span[style]')).filter(
    (span) => span.style.backgroundColor === HIGHLIGHT,
  );

const highlighted = (container: HTMLElement) => highlightSpans(container).map((span) => span.textContent);

describe('useGetTextDifferences', () => {
  it('by default diffs characters: removed parts highlighted, unchanged kept, added left out', () => {
    const container = renderDiff('Bakery Nordlicht', 'Bakery Nordlich', HIGHLIGHT);

    expect(container.textContent).toBe('Bakery Nordlicht');
    expect(highlighted(container)).toEqual(['t']);
  });

  it('leaves out a non-blank added part', () => {
    const container = renderDiff('abc', 'abXc', HIGHLIGHT);

    expect(container.textContent).toBe('abc');
    expect(highlighted(container)).toEqual([]);
  });

  it('keeps a whitespace-only added part so the words do not run together', () => {
    const container = renderDiff('Nordlicht Bakery', 'Nordlicht  Bakery', HIGHLIGHT);

    expect(container.textContent).toBe('Nordlicht  Bakery');
  });

  it('diffs whole words with DiffMethod.Words', () => {
    const container = renderDiff('fresh bread daily', 'fresh rolls daily', HIGHLIGHT, DiffMethod.Words);

    expect(highlighted(container)).toEqual(['bread']);
  });

  it('renders plain text when more than maxDifferenceRatio of it differs', () => {
    const container = renderDiff('fresh bread daily', 'totally different', HIGHLIGHT, DiffMethod.Words, 0.2);

    expect(container.textContent).toBe('fresh bread daily');
    expect(highlighted(container)).toEqual([]);
  });

  it('still highlights when the difference stays under maxDifferenceRatio', () => {
    const container = renderDiff(
      'fresh bread baked every morning in Berlin',
      'fresh rolls baked every morning in Berlin',
      HIGHLIGHT,
      DiffMethod.Words,
      0.2,
    );

    expect(highlighted(container)).toEqual(['bread']);
  });

  it('shows HTML in the value as text, never as markup', () => {
    const container = renderDiff('<b>Bakery</b> & Co', '<b>Bakery</b> & Co', HIGHLIGHT);

    expect(container.querySelector('b')).toBeNull();
    expect(container.textContent).toBe('<b>Bakery</b> & Co');
  });
});
