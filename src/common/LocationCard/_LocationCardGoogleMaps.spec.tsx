import { render, screen } from '@testing-library/react';
import { VanguardEnvironmentProvider } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';
import { LocationCardGoogleMaps } from './LocationCardGoogleMaps';

const loaderCalls: unknown[][] = [];

vi.mock('@custom-hooks/use-google-map-api-loader', () => ({
  useGoogleMapApiLoader: (...args: unknown[]) => {
    loaderCalls.push(args);
    return { isLoaded: true, loadError: undefined };
  },
}));

vi.mock('@vanguard/GoogleMaps', () => ({
  defaultGoogleMarker: () => '<svg/>',
  GoogleMaps: (props: { apiKey?: string; mapId?: string; languageCode?: string; children?: React.ReactNode }) => (
    <div
      data-testid={'google-map'}
      data-api-key={props.apiKey}
      data-map-id={props.mapId}
      data-language-code={props.languageCode}
    >
      {props.children}
    </div>
  ),
  GoogleMapsAdvancedMarker: (props: { children?: React.ReactNode }) => (
    <div data-testid={'marker'}>{props.children}</div>
  ),
  GoogleMapsAdvancedMarkerContent: () => null,
}));

describe('LocationCardGoogleMaps', () => {
  test('takes key, map id and language from the environment', async () => {
    render(
      <VanguardEnvironmentProvider value={{ googleMaps: { apiKey: 'key-1', mapId: 'map-1', languageCode: 'de' } }}>
        <LocationCardGoogleMaps lat={'52.5'} lng={'13.4'} />
      </VanguardEnvironmentProvider>,
    );

    const map = await screen.findByTestId('google-map');
    expect(map.getAttribute('data-api-key')).toBe('key-1');
    expect(map.getAttribute('data-map-id')).toBe('map-1');
    expect(map.getAttribute('data-language-code')).toBe('de');
    expect(loaderCalls.at(-1)?.slice(1)).toEqual(['key-1', 'de']);
    expect(screen.getByTestId('marker')).toBeTruthy();
  });

  test('uses the original map id with no environment provider', async () => {
    render(<LocationCardGoogleMaps lat={'52.5'} lng={'13.4'} />);

    expect((await screen.findByTestId('google-map')).getAttribute('data-map-id')).toBe('DEMO_MAP_ID');
  });

  test.each([{ apiKey: 'key-1' }, { apiKey: 'key-1', mapId: '' }])(
    'uses the original map id when the provider gives %j',
    async (googleMaps) => {
      render(
        <VanguardEnvironmentProvider value={{ googleMaps }}>
          <LocationCardGoogleMaps lat={'52.5'} lng={'13.4'} />
        </VanguardEnvironmentProvider>,
      );

      const map = await screen.findByTestId('google-map');
      expect(map.getAttribute('data-api-key')).toBe('key-1');
      expect(map.getAttribute('data-map-id')).toBe('DEMO_MAP_ID');
      expect(screen.getByTestId('marker')).toBeTruthy();
    },
  );

  test('leaves the marker out for an invalid position', async () => {
    render(<LocationCardGoogleMaps lat={'not a number'} lng={''} />);

    await screen.findByTestId('google-map');
    expect(screen.queryByTestId('marker')).toBeNull();
  });
});
