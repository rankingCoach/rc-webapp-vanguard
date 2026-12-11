import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { LocationServiceAreasList } from './LocationServiceAreasList';

describe('LocationServiceAreasList', () => {
  it('shows one tag per service area', async () => {
    const { container } = render(
      <LocationServiceAreasList
        serviceAreas={{
          elements: [
            { serviceAreaId: 1, serviceArea: { name: 'London' } },
            { serviceAreaId: 2, serviceArea: { name: 'Soho' } },
          ],
        }}
      />,
    );
    expect(container.querySelector('[data-slot="location-service-areas-list"]')).not.toBeNull();
    expect(await screen.findByText('London')).not.toBeNull();
    expect(screen.queryByText('Soho')).not.toBeNull();
  });
});
