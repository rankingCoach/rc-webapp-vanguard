import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { ViewInsightsBtn } from './ViewInsightsBtn';

test('delegates navigation from the View insights button', () => {
  const onViewInsights = vi.fn();
  render(<ViewInsightsBtn onViewInsights={onViewInsights} />);
  fireEvent.click(screen.getByRole('button', { name: 'View insights' }));
  expect(onViewInsights).toHaveBeenCalledOnce();
});
