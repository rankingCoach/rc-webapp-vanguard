import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { BusinessProfileCompletenessDumb } from './BusinessProfileCompleteness';

test('shows the rounded score and lets only the host-authorized action run', () => {
  const onCtaClick = vi.fn();
  const data = { completionPercentage: 70.4, topRecommendedAction: 'Add opening hours' };
  const { rerender } = render(<BusinessProfileCompletenessDumb isLoading={false} profileCompleteness={data} />);
  expect(screen.getByText('70%')).toBeInTheDocument();
  expect(screen.getByText('Add opening hours')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Complete business profile' })).not.toBeInTheDocument();

  rerender(<BusinessProfileCompletenessDumb isLoading={false} profileCompleteness={data} canManageOnlinePresence onCtaClick={onCtaClick} />);
  fireEvent.click(screen.getByRole('button', { name: 'Complete business profile' }));
  expect(onCtaClick).toHaveBeenCalledOnce();
});
