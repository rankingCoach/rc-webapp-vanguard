import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { Details } from './Details';

const props = {
  title: 'Business Details',
  editLabel: 'Edit business details',
  companyName: 'Market Bakery',
  email: 'orders@example.test',
  website: { url: 'https://example.test', secure: true, securityLabel: 'Your domain uses HTTPS.' },
};

test('shows supplied business details and delegates editing', () => {
  const onEdit = vi.fn();
  render(<Details {...props} onEdit={onEdit} />);

  expect(screen.getByText('Market Bakery')).toBeInTheDocument();
  expect(screen.getByText('orders@example.test')).toBeInTheDocument();
  expect(screen.getByText('https://example.test')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button'));
  expect(onEdit).toHaveBeenCalledOnce();
});

test.each([{ type: 'businessSummary' as const }, { hideWebsiteUrl: true }])('omits the website when hidden by %j', (reason) => {
  render(<Details {...props} {...reason} />);
  expect(screen.queryByText('https://example.test')).not.toBeInTheDocument();
  expect(screen.getByText('orders@example.test')).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
