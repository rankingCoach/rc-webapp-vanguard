import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { StatusInfo, type StatusInfoProps } from './StatusInfo';

test('shows the current badge, uses the host budget string and suppresses actions while a status change is pending', async () => {
  const buttonCta = vi.fn();
  const props: StatusInfoProps = {
    title: 'Campaign overview',
    description: 'Budget %amount%',
    formattedBudgetAmount: '$50.00',
    status: 'ACTIVE',
    badgeStatus: 'success',
    statusLabel: 'Active',
    button: 'Pause campaign',
    buttonCta,
  };
  const { rerender } = render(<StatusInfo {...props} />);
  expect(screen.getByText('Active')).toBeVisible();
  expect(screen.getByText('Budget $50.00')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Pause campaign' }));
  expect(buttonCta).toHaveBeenCalledOnce();

  rerender(<StatusInfo {...props} requestedStatus="PAUSED" />);
  expect(screen.getByText('Active')).toBeVisible();
  await waitFor(() => {
    expect(screen.getByText('You have requested to pause the campaign!')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Pause campaign' })).not.toBeInTheDocument();
  });
});
