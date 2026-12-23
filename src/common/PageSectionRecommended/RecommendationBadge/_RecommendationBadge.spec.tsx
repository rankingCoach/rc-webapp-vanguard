import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { RecommendationBadge } from './RecommendationBadge';

// The accent (GST-33, SWP-35): a recommendation is the accent pill "Recommended"; a missing connection stays a warning.
describe('RecommendationBadge', () => {
  it('shows a recommendation as the accent pill Recommended', () => {
    render(<RecommendationBadge testId="badge" title="Recommendation" />);
    expect(screen.getByTestId('badge')).toHaveTextContent('Recommended');
  });

  it("keeps the attention tone a warning tag with the caller's text, never the accent", () => {
    render(<RecommendationBadge testId="badge" title="Needs your attention" tone="attention" />);
    const badge = screen.getByTestId('badge');
    expect(badge).toHaveTextContent('Needs your attention');
    expect(badge).not.toHaveTextContent('Recommended');
  });
});
