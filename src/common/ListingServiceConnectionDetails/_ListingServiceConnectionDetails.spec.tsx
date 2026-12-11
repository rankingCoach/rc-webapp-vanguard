import { renderWithDesignLanguage } from '@test-utils/test-utils';
import { fireEvent, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { ListingServiceConnectionDetails } from './ListingServiceConnectionDetails';

test.each([false, true])('connects from the card (design language: %s)', (designLanguage) => {
  const onConnectClick = vi.fn();
  renderWithDesignLanguage(
    designLanguage,
    <ListingServiceConnectionDetails
      insideSurfaceCard
      listingServiceTitleConfig={{ title: 'LinkedIn', getDisconnectAction: () => undefined, hasListingService: true }}
      onConnectClick={onConnectClick}
    />,
  );

  expect(screen.getByText('LinkedIn')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
  expect(onConnectClick).toHaveBeenCalledOnce();
  expect(screen.queryByTestId('ListingService_Status')).toBeNull();
});

test.each([false, true])(
  'shows the status, page links and disconnect action (design language: %s)',
  (designLanguage) => {
    renderWithDesignLanguage(
      designLanguage,
      <ListingServiceConnectionDetails
        insideSurfaceCard
        listingServiceTitleConfig={{
          title: 'Facebook and Instagram',
          isConnected: true,
          hasListingService: true,
          listingUrl: 'https://example.com/facebook',
          viewListingUrlText: 'View Facebook',
          getDisconnectAction: () => vi.fn(),
        }}
        instagramPageUrl="https://example.com/instagram"
        onConnectClick={vi.fn()}
      />,
    );

    expect(screen.getByTestId('ListingService_Status')).toHaveTextContent('Connected');
    expect(screen.getByRole('link', { name: 'View Facebook' })).toHaveAttribute('href', 'https://example.com/facebook');
    expect(screen.getByRole('link', { name: 'View Instagram' })).toHaveAttribute(
      'href',
      'https://example.com/instagram',
    );
    expect(screen.getByTestId('ListingService_TitleDisconnectBtn')).toHaveTextContent('Disconnect');
    expect(screen.queryByRole('button', { name: 'Connect' })).toBeNull();
  },
);

test('simplified view shows the title without card actions', () => {
  renderWithDesignLanguage(
    true,
    <ListingServiceConnectionDetails
      simplifiedView
      insideSurfaceCard
      listingServiceTitleConfig={{
        title: 'Google Business Profile',
        isConnected: true,
        getDisconnectAction: () => vi.fn(),
      }}
      onConnectClick={vi.fn()}
    />,
  );

  expect(screen.getByText('Google Business Profile')).toBeVisible();
  expect(screen.queryByTestId('ListingService_Status')).toBeNull();
  expect(screen.queryByTestId('ListingService_TitleDisconnectBtn')).toBeNull();
});

test.each([false, true])('renders the host notice in the card (design language: %s)', (designLanguage) => {
  renderWithDesignLanguage(
    designLanguage,
    <ListingServiceConnectionDetails
      insideSurfaceCard
      listingServiceTitleConfig={{ title: 'Facebook and Instagram', getDisconnectAction: () => undefined }}
      onConnectClick={vi.fn()}
      renderInstagramNotice={(className) => <div className={className}>Connect Instagram</div>}
    />,
  );

  expect(screen.getByText('Connect Instagram')).toBeVisible();
});
