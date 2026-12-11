import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { AgentIncentiveBanner } from './AgentIncentiveBanner';

test('only presents the agent CTA when the caller can open it', () => {
  const onOpen = vi.fn();
  const copy = { title: 'Update your listings', description: 'Get help from Ado.', buttonText: 'Publish listings' };
  const { rerender } = render(<AgentIncentiveBanner {...copy} canOpenAgent={false} onOpen={onOpen} />);
  expect(screen.queryByRole('button', { name: 'Publish listings' })).not.toBeInTheDocument();

  rerender(<AgentIncentiveBanner {...copy} canOpenAgent onOpen={onOpen} variant="slim" />);
  expect(screen.getByText('Update your listings')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Publish listings' }));
  expect(onOpen).toHaveBeenCalledOnce();
});
