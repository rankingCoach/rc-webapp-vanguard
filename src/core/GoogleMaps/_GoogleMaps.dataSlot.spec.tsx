import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { GoogleMapsAdvancedMarkerContent } from './GoogleMapsAdvancedMarker/GoogleMapsAdvancedMarkerContent';
import { GoogleMaps } from './GoogleMaps';

describe('GoogleMaps data-slot contract', () => {
  it('slots the map root, also before the Maps API has loaded', () => {
    const { container } = render(<GoogleMaps isJsApiLoaded={false} />);
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe('google-maps');
  });

  it('slots the advanced marker content, as the default pin and as an image', () => {
    const pin = render(<GoogleMapsAdvancedMarkerContent />);
    expect(pin.container.firstElementChild?.getAttribute('data-slot')).toBe('google-maps-advanced-marker-content');
    const img = render(<GoogleMapsAdvancedMarkerContent icon={'data:image/png;base64,AA=='} />);
    expect(img.container.firstElementChild?.tagName).toBe('IMG');
    expect(img.container.firstElementChild?.getAttribute('data-slot')).toBe('google-maps-advanced-marker-content');
  });
});
