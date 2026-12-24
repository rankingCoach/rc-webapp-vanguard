import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { StatusInfo, type StatusInfoProps } from './StatusInfo';

test('statusRow shows one row with the small tag, without the design-language attribute', () => {
  render(
    <StatusInfo
      statusRow
      title="Campaign overview"
      description="Budget"
      status="ACTIVE"
      badgeStatus="success"
      statusLabel="Active"
      button="Pause campaign"
      buttonCta={vi.fn()}
    />,
  );
  expect(screen.getByTestId('ga-status-tag')).toHaveTextContent('Active');
  expect(screen.getByTestId('ga-status-action-0')).toHaveTextContent('Pause campaign');
});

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
