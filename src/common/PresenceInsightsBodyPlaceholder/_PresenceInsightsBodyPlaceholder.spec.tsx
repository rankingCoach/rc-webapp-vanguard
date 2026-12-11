import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { PresenceInsightsBodyPlaceholder } from './PresenceInsightsBodyPlaceholder';

test('shows three summary skeletons followed by the taller chart skeleton', () => {
  render(<PresenceInsightsBodyPlaceholder />);

  const skeletons = screen.getAllByTestId('Skeleton');
  expect(skeletons.map((skeleton) => skeleton.style.height)).toEqual(['200px', '200px', '200px', '350px']);
  expect(skeletons[3]).toHaveStyle({ width: 'auto' });
});
