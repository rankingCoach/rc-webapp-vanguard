import { render, screen, waitFor } from '@testing-library/react';
import { expect, test } from 'vitest';
import StatusPill from './StatusPill';

test.each([
  [undefined, 'neutral'],
  ['green', 'success'],
  ['amber', 'warning'],
  ['red', 'danger'],
  ['gray', 'neutral'],
  ['blue', 'info'],
  ['error', 'danger'],
] as const)('maps %s to the %s badge tone', (status, tone) => {
  render(
    <StatusPill status={status} testId="status">
      Campaign status
    </StatusPill>,
  );

  expect(screen.getByTestId('status')).toHaveAttribute('data-status', status ?? 'gray');
  expect(screen.getByText('Campaign status').closest('[data-slot="status-badge"]')).toHaveAttribute(
    'data-status',
    tone,
  );
});

test('shows an error icon only when the error pill is not compact', async () => {
  const { rerender } = render(
    <StatusPill status="error" testId="status">
      Publishing failed
    </StatusPill>,
  );
  const icon = () => screen.getByTestId('status').querySelector('[data-slot="icon"]');

  await waitFor(() => expect(icon()).toBeInTheDocument());
  rerender(
    <StatusPill status="error" compact testId="status">
      Publishing failed
    </StatusPill>,
  );
  await waitFor(() => expect(icon()).toBeNull());
  rerender(
    <StatusPill status="red" testId="status">
      Publishing failed
    </StatusPill>,
  );
  await waitFor(() => expect(icon()).toBeNull());
});
