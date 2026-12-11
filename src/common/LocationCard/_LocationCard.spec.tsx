import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';
import { LocationCard, type LocationCardLocation } from './LocationCard';
import { LocationCardSourceType } from './LocationCardSource/LocationCardSource';

// The map needs the Google Maps JS API; the card's own states are what is tested here.
vi.mock('./LocationCardGoogleMaps', () => ({
  LocationCardGoogleMaps: () => <div data-testid={'location-card-map'} />,
}));

const location: LocationCardLocation = {
  company: {
    doingBusinessAsName: 'Nordlicht Bakery',
    contactInfos: { elements: [{ type: 'PHONE', value: '+49 30 1234567' }] },
  },
  address: { formattedAddress: 'Hauptstraße 1, 10115 Berlin', geoPoint: { lat: 52.53, lng: 13.38 } },
  website: { domain: { name: 'nordlicht-bakery.de' } },
  categories: { primary: { name: 'Bakery' } },
};

describe('LocationCard component tests', () => {
  test('should render', async () => {
    render(<LocationCard googleLocation={{}} showImage={false} showOnMap={false} cta={undefined} />);
  });

  test('shows name, category, address, website, phone and the cta', () => {
    render(<LocationCard googleLocation={location} cta={<button type={'button'}>Connect</button>} />);

    expect(screen.getByText('Nordlicht Bakery')).toBeInTheDocument();
    expect(screen.getByText('Bakery')).toBeInTheDocument();
    expect(screen.getByText('Hauptstraße 1, 10115 Berlin')).toBeInTheDocument();
    expect(screen.getByText('nordlicht-bakery.de')).toBeInTheDocument();
    expect(screen.getByText('+49 30 1234567')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Connect' })).toBeInTheDocument();
  });

  test('reads a Google category list when there is no primary category', () => {
    render(<LocationCard googleLocation={{ ...location, categories: { elements: [{ name: 'Cafe' }] } }} cta={null} />);

    expect(screen.getByText('Cafe')).toBeInTheDocument();
  });

  test('offers "Show on map" only with an address and showOnMap', () => {
    const { unmount } = render(<LocationCard googleLocation={location} cta={null} />);
    expect(screen.getByText('Show on map')).toBeInTheDocument();
    unmount();

    render(<LocationCard googleLocation={location} cta={null} showOnMap={false} />);
    expect(screen.queryByText('Show on map')).toBeNull();
  });

  test.each([
    [{ requiresVerification: true }, 'This listing is not verified. To connect you must verify it.'],
    [{ isSuspended: true }, 'This listing is suspended and you cannot connect it right now.'],
    [{ hasOwnershipConflict: true }, 'This listing is a duplicate of another you own.'],
  ])('shows the listing state %o', (locationState, message) => {
    render(<LocationCard googleLocation={{ ...location, locationState }} cta={null} />);

    expect(screen.getByText(message)).toBeInTheDocument();
  });

  test('shows the source under the photo when asked', () => {
    render(
      <LocationCard
        googleLocation={{ ...location, mediaItems: { elements: [{ type: 'photo', publicUrl: '/photo.png' }] } }}
        cta={null}
        showImage
        showSource
        source={LocationCardSourceType.FACEBOOK}
      />,
    );

    expect(screen.getByRole('img')).toHaveAttribute('src', '/photo.png');
    expect(screen.getByText('Facebook')).toBeInTheDocument();
  });
});
