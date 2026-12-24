import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import { describe, expect, it } from 'vitest';
import { AccentPill } from './AccentPill';
import { ACCENT_PILL_LABELS, AccentPillKind } from './accent-pill-labels';

describe('AccentPill', () => {
  it.each(Object.keys(ACCENT_PILL_LABELS) as AccentPillKind[])('is named by its word: %s', (kind) => {
    render(<AccentPill kind={kind} testId="pill" />);
    expect(screen.getByTestId('pill')).toHaveTextContent(ACCENT_PILL_LABELS[kind]);
    expect(screen.getByTestId('pill')).not.toHaveAttribute('aria-hidden');
  });

  it('uses the agreed words', () => {
    expect(ACCENT_PILL_LABELS).toEqual({
      new: 'New',
      rankOne: 'Rank 1',
      bestResult: 'Best result',
      adoSuggests: 'ADO suggests',
      recommended: 'Recommended',
    });
  });
});
