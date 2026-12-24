import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { FBAndIGConnectModal } from './FBAndIGConnectModal';
import { FBAndIGConnectModal as Canonical, FBAnsIGConnectModal } from './index';

test('shows the instructions for both account flows and delegates the two actions', () => {
  const close = vi.fn();
  const connect = vi.fn();
  const { rerender } = render(<FBAndIGConnectModal close={close} type="FBAndIG" ctaPositive={connect} />);
  expect(screen.getByText('Connect your Facebook and Instagram')).toBeInTheDocument();
  expect(screen.getByText(/establish the connection/)).toBeInTheDocument();

  rerender(<FBAndIGConnectModal close={close} type="IG" FBConnectedPage="Market Cafe" ctaPositive={connect} />);
  expect(screen.getByText('Connect your Instagram')).toBeInTheDocument();
  expect(screen.getByText(/Market Cafe/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Connect account' }));
  expect(connect).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(close).toHaveBeenCalledTimes(1);
});

test('keeps the misspelled name as an alias of the same component', () => {
  expect(FBAnsIGConnectModal).toBe(Canonical);
});

test('shows the illustration the host passes', () => {
  render(
    <FBAndIGConnectModal close={vi.fn()} type="FBAndIG" ctaPositive={vi.fn()} illustrationSrc="steps-picto.svg" />,
  );
  const row = screen.getByText('More steps will follow to finish this process.').closest('div');
  expect(row?.querySelector('img')?.getAttribute('src')).toBe('steps-picto.svg');
});

test('shows no illustration without illustrationSrc', () => {
  render(<FBAndIGConnectModal close={vi.fn()} type="FBAndIG" ctaPositive={vi.fn()} />);
  const row = screen.getByText('More steps will follow to finish this process.').closest('div');
  expect(row?.querySelector('img')).toBeNull();
});
