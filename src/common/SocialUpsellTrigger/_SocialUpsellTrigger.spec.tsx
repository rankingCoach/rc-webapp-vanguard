import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { SocialUpsellTrigger } from './SocialUpsellTrigger';

test('lets the host control eligibility and delegates the upgrade action', () => {
  const onUpgrade = vi.fn();
  const copy = { title: 'Manage your posts', description: 'Schedule social updates.', ctaText: 'See options' };
  const { rerender } = render(<SocialUpsellTrigger {...copy} eligible={false} onUpgrade={onUpgrade} />);
  expect(screen.queryByRole('button', { name: 'See options' })).not.toBeInTheDocument();

  rerender(<SocialUpsellTrigger {...copy} eligible onUpgrade={onUpgrade} roundedCta />);
  expect(screen.getByText('Manage your posts')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'See options' }));
  expect(onUpgrade).toHaveBeenCalledOnce();
});
