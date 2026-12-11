import { render, screen, waitFor } from '@testing-library/react';
import { expect, test } from 'vitest';
import { AccountInsightItem } from './AccountInsightItem';

test('accepts empty metric fields', () => {
  render(<AccountInsightItem infoText="" text="" value="" />);
});

test('suppresses footer notes and help affordances in reports while retaining the figure', async () => {
  const props = { text: 'Clicks', value: '1,234', infoText: 'Interactions', footerNote: 'Over the last week' };
  const { container, rerender } = render(<AccountInsightItem {...props} />);
  expect(screen.getByText('Over the last week')).toBeInTheDocument();
  expect(container.querySelector('[data-slot="info-icon"]')).toBeInTheDocument();

  rerender(<AccountInsightItem {...props} isReport />);
  expect(screen.getByText('1,234')).toBeInTheDocument();
  await waitFor(() => {
    expect(screen.queryByText('Over the last week')).not.toBeInTheDocument();
    expect(container.querySelector('[data-slot="info-icon"]')).not.toBeInTheDocument();
  });
});
