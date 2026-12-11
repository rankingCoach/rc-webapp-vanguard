import '@testing-library/jest-dom/vitest';
import { DESIGN_LANGUAGE_BODY_ATTRIBUTE } from '@helpers/is-design-language';
import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, test } from 'vitest';
import { RecommendationBadge } from './RecommendationBadge';

describe('RecommendationBadge component tests', () => {
  test('should render', async () => {
    render(<RecommendationBadge />);
  });

  it("keeps the ribbon with the caller's text", () => {
    render(<RecommendationBadge testId="badge" title="Recommendation" />);
    expect(screen.getByText('Recommendation')).toBeInTheDocument();
  });
});

// The accent (GST-33, SWP-35): a recommendation is the accent pill "Recommended"; a missing connection stays a warning.
describe('RecommendationBadge tag', () => {
  beforeEach(() => {
    document.body.setAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, '');
  });

  afterEach(() => {
    document.body.removeAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE);
  });

  it('shows a recommendation as the accent pill Recommended', () => {
    render(<RecommendationBadge testId="badge" title="Recommendation" variant="tag" tone="recommendation" />);
    expect(screen.getByTestId('badge')).toHaveTextContent('Recommended');
  });

  it("keeps the attention tone a warning tag with the caller's text, never the accent", () => {
    render(<RecommendationBadge testId="badge" title="Needs your attention" variant="tag" tone="attention" />);
    const badge = screen.getByTestId('badge');
    expect(badge).toHaveTextContent('Needs your attention');
    expect(badge).not.toHaveTextContent('Recommended');
  });
});
