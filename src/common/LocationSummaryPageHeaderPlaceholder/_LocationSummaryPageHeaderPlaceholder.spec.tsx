import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  LocationSummaryPageHeaderPlaceholderInfoOnCover,
  LocationSummaryPageHeaderPlaceholderShort,
  LocationSummaryPageHeaderPlaceholderTall,
} from './LocationSummaryPageHeaderPlaceholder';

const placeholder = () => screen.getByTestId('LocationSummaryPageHeaderPlaceholder');

describe('LocationSummaryPageHeaderPlaceholder', () => {
  it.each([
    ['Tall', LocationSummaryPageHeaderPlaceholderTall],
    ['Short', LocationSummaryPageHeaderPlaceholderShort],
  ] as const)(
    '%s has cover, title and subtitle placeholders',
    (_name, Variant) => {
      render(<Variant />);
      const [cover, title, subtitle] = within(placeholder()).getAllByTestId('Skeleton');

      expect(cover).toBeInTheDocument();
      expect(title).toHaveStyle({ borderRadius: '4px' });
      expect(subtitle).toHaveStyle({ borderRadius: '2px' });
      expect(within(placeholder()).getAllByTestId('Skeleton')).toHaveLength(3);
    },
  );

  it('uses the host cover height and keeps the hanging logo as a separate shape', () => {
    render(<LocationSummaryPageHeaderPlaceholderInfoOnCover coverHeightPx={260} />);
    const [cover, logo] = within(placeholder()).getAllByTestId('Skeleton');

    expect(within(placeholder()).getAllByTestId('Skeleton')).toHaveLength(2);
    expect(cover.parentElement).toHaveStyle({ height: '260px' });
    expect(cover.parentElement).not.toBe(logo.parentElement);
    expect(Number.parseFloat(cover.style.borderRadius)).toBe(0);
    expect(Number.parseFloat(logo.style.borderRadius)).toBe(0);
  });
});
