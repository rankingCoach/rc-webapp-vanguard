import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { BusinessConnectAccountsBoard } from './BusinessConnectAccountsBoard';

test('substitutes the loading placeholder and wraps only supplied service panels in cards', () => {
  const services = { google: <button>Connect Google</button>, linkedin: <button>Connect LinkedIn</button> };
  const loadingFallback = <div>Loading connections</div>;
  const { rerender } = render(<BusinessConnectAccountsBoard services={services} isLoading loadingFallback={loadingFallback} />);
  expect(screen.getByText('Loading connections')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Connect Google' })).not.toBeInTheDocument();

  rerender(<BusinessConnectAccountsBoard services={services} layout="cards" />);
  expect(within(screen.getByTestId('connections-card-google')).getByRole('button', { name: 'Connect Google' })).toBeVisible();
  expect(screen.getByTestId('connections-card-linkedin')).toBeInTheDocument();
  expect(screen.queryByTestId('connections-card-facebook')).not.toBeInTheDocument();
});
