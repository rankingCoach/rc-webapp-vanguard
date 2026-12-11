import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { GaPitchCard } from './GaPitchCard';

test('renders the pitch with its caller-supplied notice, actions and preview', () => {
  render(
    <GaPitchCard
      testId="pitch"
      sentence="Reach more local customers"
      notice="Campaign approval required"
      actions={<button type="button">Start campaign</button>}
      demo="Ad preview"
    />,
  );
  const pitch = within(screen.getByTestId('pitch'));
  expect(screen.getByTestId('pitch')).toHaveTextContent('Instantly boost your customer inflow');
  expect(pitch.getByText('Reach more local customers')).toBeInTheDocument();
  expect(pitch.getByText('Campaign approval required')).toBeInTheDocument();
  expect(pitch.getByRole('button', { name: 'Start campaign' })).toBeVisible();
  expect(pitch.getByText('Ad preview')).toBeInTheDocument();
});
