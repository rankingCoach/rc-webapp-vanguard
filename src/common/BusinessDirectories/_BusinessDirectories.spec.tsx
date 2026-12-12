import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { BusinessDirectories, type BusinessDirectoriesProps } from './BusinessDirectories';

const base: BusinessDirectoriesProps = {
  loaded: true,
  isConnected: false,
  isFullyOperational: true,
  dataSource: 'checker',
  canPublish: false,
  canManageOnlinePresence: true,
  checkerStats: { total: 10, listed: 3, notListed: 5, incomplete: 2 },
  directoriesStats: { total: 10, noAccess: 3, publishing: 2, published: 5 },
};

test('shows checker counts and only offers its action to users with rights', () => {
  const onViewListings = vi.fn();
  const { rerender } = render(<BusinessDirectories {...base} onViewListings={onViewListings} />);
  expect(screen.getByText('Not found in 50% of directories')).toBeVisible();
  expect(screen.getByText('2 (20%)')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'See details' }));
  expect(onViewListings).toHaveBeenCalledOnce();
  rerender(<BusinessDirectories {...base} canManageOnlinePresence={false} onViewListings={onViewListings} />);
  expect(screen.queryByRole('button', { name: 'See details' })).not.toBeInTheDocument();
});

test('shows the connected service counts and hides empty or unavailable results', () => {
  const props: BusinessDirectoriesProps = {
    ...base,
    isConnected: true,
    dataSource: 'listingService',
    onViewListings: vi.fn(),
  };
  const { container, rerender } = render(<BusinessDirectories {...props} />);
  expect(screen.getByText('Published')).toBeVisible();
  expect(screen.getByText('5/50%')).toBeVisible();
  expect(screen.getByText('No access')).toBeVisible();
  rerender(
    <BusinessDirectories {...props} directoriesStats={{ total: 0, noAccess: 0, publishing: 0, published: 0 }} />,
  );
  expect(container).toBeEmptyDOMElement();
  rerender(<BusinessDirectories {...props} isFullyOperational={false} />);
  expect(container).toBeEmptyDOMElement();
});
