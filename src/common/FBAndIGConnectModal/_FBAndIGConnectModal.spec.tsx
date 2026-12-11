import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { FBAnsIGConnectModal } from './FBAndIGConnectModal';

test('shows the instructions for both account flows and delegates the two actions', () => {
  const close = vi.fn();
  const connect = vi.fn();
  const { rerender } = render(<FBAnsIGConnectModal close={close} type="FBAndIG" ctaPositive={connect} />);
  expect(screen.getByText('Connect your Facebook and Instagram')).toBeInTheDocument();
  expect(screen.getByText(/establish the connection/)).toBeInTheDocument();

  rerender(<FBAnsIGConnectModal close={close} type="IG" FBConnectedPage="Market Cafe" ctaPositive={connect} />);
  expect(screen.getByText('Connect your Instagram')).toBeInTheDocument();
  expect(screen.getByText(/Market Cafe/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Connect account' }));
  expect(connect).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(close).toHaveBeenCalledTimes(1);
});
