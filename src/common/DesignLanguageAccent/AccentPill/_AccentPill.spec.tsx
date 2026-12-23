import { DESIGN_LANGUAGE_BODY_ATTRIBUTE } from '@helpers/is-design-language';
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { AccentPill } from './AccentPill';
import { ACCENT_PILL_LABELS, AccentPillKind } from './accent-pill-labels';

describe('AccentPill', () => {
  afterEach(() => {
    document.body.removeAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE);
  });

  it('renders nothing without the design language', () => {
    render(<AccentPill kind="new" testId="pill" />);
    expect(screen.queryByTestId('pill')).toBeNull();
  });

  it('is there without the design language when every look asks for it', () => {
    render(<AccentPill kind="recommended" everyLook testId="pill" />);
    expect(screen.getByTestId('pill')).toHaveTextContent('Recommended');
  });

  it.each(Object.keys(ACCENT_PILL_LABELS) as AccentPillKind[])('is named by its word: %s', (kind) => {
    document.body.setAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, '');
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
