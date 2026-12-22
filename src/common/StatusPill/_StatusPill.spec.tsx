import { render, screen } from '@testing-library/react';
import badgeStyles from '@vanguard/StatusBadge/StatusBadge.module.scss';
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

test('shows the badge dot only on an error pill that is not compact', () => {
  const { rerender } = render(
    <StatusPill status="error" testId="status">
      Publishing failed
    </StatusPill>,
  );
  // The dot is the toned badge's ::before, drawn unless the badge has the no-icon class.
  const hasDot = () => {
    const badge = screen.getByTestId('status').querySelector('[data-slot="status-badge"][data-tone="danger"]')!;
    return !badge.classList.contains(badgeStyles.statusBadgeNoIcon);
  };

  expect(hasDot()).toBe(true);
  rerender(
    <StatusPill status="error" compact testId="status">
      Publishing failed
    </StatusPill>,
  );
  expect(hasDot()).toBe(false);
  rerender(
    <StatusPill status="red" testId="status">
      Publishing failed
    </StatusPill>,
  );
  expect(hasDot()).toBe(false);
});
