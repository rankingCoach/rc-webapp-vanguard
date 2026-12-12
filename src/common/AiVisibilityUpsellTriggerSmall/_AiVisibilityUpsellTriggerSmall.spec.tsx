import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { AiVisibilityUpsellTriggerSmall } from './AiVisibilityUpsellTriggerSmall';

test('shows no promotion without an eligible upgrade and calls the host when activated', () => {
  const onUpgrade = vi.fn();
  const { rerender } = render(<AiVisibilityUpsellTriggerSmall hasUpgrades={false} onUpgrade={onUpgrade} />);
  expect(screen.queryByRole('button', { name: 'Upgrade now' })).not.toBeInTheDocument();

  rerender(<AiVisibilityUpsellTriggerSmall hasUpgrades onUpgrade={onUpgrade} />);
  expect(screen.getByText('Get more searches, recurring analysis and history tracking')).toBeVisible();
  screen.getByRole('button', { name: 'Upgrade now' }).click();
  expect(onUpgrade).toHaveBeenCalledOnce();
});
