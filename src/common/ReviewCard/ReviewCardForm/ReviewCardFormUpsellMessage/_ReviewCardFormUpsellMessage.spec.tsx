import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { ReviewCardFormUpsellMessage } from './ReviewCardFormUpsellMessage';

vi.mock('@vanguard/StyledSVG/StyledSVG', () => ({
  StyledSVG: ({ src }: { src?: string }) => <img data-testid="upsell-picture" src={src} alt="" />,
}));

it('renders the upsell and its illustration, and delegates the upgrade', async () => {
  const onUpgrade = vi.fn();
  render(<ReviewCardFormUpsellMessage hasUpgrade onUpgrade={onUpgrade} />);
  await waitFor(() =>
    expect(screen.getByTestId('upsell-picture').getAttribute('src')).toMatch(
      /^(data:image\/svg\+xml,|.*blurred_reviews\.svg)/,
    ),
  );
  await userEvent.click(screen.getByRole('button', { name: 'See upgrade options' }));
  expect(onUpgrade).toHaveBeenCalledExactlyOnceWith();
});

it('blocks the upgrade button when the host does not offer an upgrade', () => {
  render(<ReviewCardFormUpsellMessage hasUpgrade={false} onUpgrade={vi.fn()} />);
  expect(screen.getByRole('button', { name: 'See upgrade options' })).toBeDisabled();
});
