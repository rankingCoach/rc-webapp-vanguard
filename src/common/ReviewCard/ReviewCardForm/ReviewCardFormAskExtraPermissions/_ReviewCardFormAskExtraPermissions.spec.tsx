import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@test-utils/test-utils';
import { expect, it, vi } from 'vitest';
import { ReviewCardFormAskExtraPermissions } from './ReviewCardFormAskExtraPermissions';

it('renders the permissions modal and its illustration', async () => {
  const { container } = render(
    <ReviewCardFormAskExtraPermissions
      negativeCtaText="Do this later"
      text="Updated permissions are required."
      positiveCtaText="Update permissions"
      title="Additional permissions required"
      close={vi.fn()}
    />,
  );
  expect(screen.getByText('Additional permissions required')).toBeInTheDocument();
  await waitFor(() =>
    expect(container.querySelector('img[width="32"]')).toHaveAttribute(
      'src',
      expect.stringMatching(/^(data:image\/svg\+xml,|.*steps-picto\.svg)/),
    ),
  );
});
