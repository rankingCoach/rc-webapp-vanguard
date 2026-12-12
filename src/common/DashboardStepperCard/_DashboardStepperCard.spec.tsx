import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { DashboardStepperCard } from './DashboardStepperCard';

test('tracks a picked step by ID and falls back when it leaves the list', () => {
  const onClick = vi.fn();
  const first = { id: 'a', title: 'First task', description: 'First description', buttonText: 'Start first', onClick };
  const second = { id: 'b', title: 'Second task', description: 'Second description', buttonText: 'Start second', onClick };
  const pinned = { ...first, id: 'pinned', title: 'Pinned task' };
  const { rerender } = render(<DashboardStepperCard steps={[first, second]} />);
  fireEvent.click(screen.getByTestId('stepper-card-step-b'));
  expect(screen.getByText('Second task')).toBeInTheDocument();

  rerender(<DashboardStepperCard steps={[pinned, first, second]} />);
  expect(screen.getByText('Second task')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Start second' }));
  expect(onClick).toHaveBeenCalledOnce();

  rerender(<DashboardStepperCard steps={[pinned, first]} />);
  expect(screen.getByText('Pinned task')).toBeInTheDocument();
});
