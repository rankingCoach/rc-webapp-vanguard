import { render } from '@testing-library/react';
import { describe, expect, it, test } from 'vitest';
import { screen } from '@testing-library/react';
import { AdPreviewTitle } from './AdPreviewTitle';

describe('AdPreviewTitle', () => {
  test('joins the headlines that have text with one separator between each pair', () => {
    render(
      <AdPreviewTitle
        headlines={[
          { slot: 'headline1', text: 'Dentist in Lexington', isHighlighted: false },
          { slot: 'headline2', text: 'Book online', isHighlighted: true },
          { slot: 'headline3', text: '', isHighlighted: false },
        ]}
        highlightClassName="highlighted"
      />,
    );

    const title = screen.getByTestId('ad-preview-title');
    expect(title.textContent).toBe('Dentist in Lexington|Book online');
    expect(screen.getAllByText('|')).toHaveLength(1);
    expect(screen.getByText('Book online').className).toContain('highlighted');
    expect(screen.queryByTestId('ad-preview-title-placeholder')).toBeNull();
  });

  test('leaves no separator in front of a missing first headline', () => {
    render(
      <AdPreviewTitle
        headlines={[
          { slot: 'headline1', text: null, isHighlighted: false },
          { slot: 'headline2', text: 'Book online', isHighlighted: false },
        ]}
      />,
    );

    expect(screen.getByTestId('ad-preview-title').textContent).toBe('Book online');
    expect(screen.queryByText('|')).toBeNull();
  });

  test('shows a neutral placeholder bar instead of a lone separator without any headline', () => {
    render(
      <AdPreviewTitle
        headlines={[
          { slot: 'headline1', text: null, isHighlighted: false },
          { slot: 'headline2', text: undefined, isHighlighted: false },
          { slot: 'headline3', text: '  ', isHighlighted: false },
        ]}
      />,
    );

    expect(screen.queryByText('|')).toBeNull();
    expect(screen.getByTestId('ad-preview-title-placeholder').getAttribute('aria-hidden')).toBe('true');
  });
});
