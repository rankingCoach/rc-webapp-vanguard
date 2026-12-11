import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it, test } from 'vitest';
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
