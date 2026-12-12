import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';

import { BudgetUsageSlider } from './BudgetUsageSlider';

const unavailableLabel = "The daily budget can't be set for this project yet. Please contact our support.";
const props = {
  value: 10,
  formatValue: (value: number) => `EUR ${value}`,
  unavailableLabel,
  loadingLabel: 'Loading',
};

describe('BudgetUsageSlider', () => {
  test.each([
    ['an inverted range', { min: 5, max: 0 }],
    ['an empty range', { min: 0, max: 0 }],
    ['no range values', { min: null, max: null }],
  ])('shows a message instead of crashing for %s', (_, scale) => {
    render(<BudgetUsageSlider {...props} scale={scale} />);
    expect(screen.getByText(unavailableLabel)).toBeInTheDocument();
  });

  test('renders the slider for a valid range and reports a user request', async () => {
    const onValueChange = vi.fn();
    render(<BudgetUsageSlider {...props} scale={{ min: 1, max: 30 }} onValueChange={onValueChange} />);
    expect(screen.queryByText(unavailableLabel)).toBeNull();
    expect(screen.getByText('EUR 10')).toBeInTheDocument();
    const slider = screen.getByRole('slider');
    expect(slider).toHaveAttribute('aria-valuenow', '10');
    expect(onValueChange).not.toHaveBeenCalled();
    slider.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(11);
    expect(slider).toHaveAttribute('aria-valuenow', '10');
  });

  test('shows the loading message while the scale is pending', () => {
    render(<BudgetUsageSlider {...props} />);
    expect(screen.getByText('Loading')).toBeInTheDocument();
  });

  test('keeps the popover trigger for a typed range without a label', () => {
    const { container } = render(
      <BudgetUsageSlider {...props} scale={{ min: 1, max: 30, segments: [{ min: 2, max: 10, type: 'popular' }] }} />,
    );
    expect(container.querySelector('[data-budget-range="popular"] [data-slot="popover-trigger"]')).toBeInTheDocument();
  });

  test('keeps a zero-bound typed segment at the start of a negative scale', () => {
    const { container } = render(
      <BudgetUsageSlider {...props} scale={{ min: -10, max: 30, segments: [{ min: 0, max: 10, type: 'popular' }] }} />,
    );
    expect(container.querySelector('[data-budget-range="popular"]')).toHaveStyle({ left: '0%', width: '0%' });
  });

  test('renders with the untyped range omitted, as in the original range spec', () => {
    render(<BudgetUsageSlider {...props} scale={{ min: 1, max: 30, segments: [{ min: 2, max: 10 }] }} />);
    expect(screen.getByRole('slider')).toBeInTheDocument();
    expect(document.querySelector('[data-budget-range]')).toBeNull();
  });
});
