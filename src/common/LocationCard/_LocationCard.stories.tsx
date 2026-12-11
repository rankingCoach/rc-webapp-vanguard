import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import React from 'react';
import { LocationCard, type LocationCardLocation } from './LocationCard';
import { LocationCardSourceType } from './LocationCardSource/LocationCardSource';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/LocationCard',
    component: LocationCard,
    extra: {
      ...disableControls(['']),
    },
  }),
};

type Story = StoryObj<typeof LocationCard>;

const location: LocationCardLocation = {
  company: {
    doingBusinessAsName: 'Nordlicht Bakery',
    contactInfos: { elements: [{ type: 'PHONE', value: '+49 30 1234567' }] },
  },
  address: { formattedAddress: 'Hauptstraße 1, 10115 Berlin', geoPoint: { lat: 52.53, lng: 13.38 } },
  website: { domain: { name: 'nordlicht-bakery.de' } },
  categories: { primary: { name: 'Bakery' } },
};

const cta = <button type={'button'}>Connect</button>;

/** The rc-webapp "mandatory props" story: an empty location. */
export const MandatoryProps: Story = { args: { googleLocation: {}, showImage: false, showOnMap: false } };

/** All fields, the placeholder image, the source and the map toggle (the map needs a Google Maps key). */
export const AllProps: Story = {
  args: {
    googleLocation: location,
    cta,
    showImage: true,
    showOnMap: true,
    showSource: true,
    source: LocationCardSourceType.GOOGLE,
  },
};

export const NotVerified: Story = {
  args: { googleLocation: { ...location, locationState: { requiresVerification: true } }, cta },
};

export const Suspended: Story = {
  args: { googleLocation: { ...location, locationState: { isSuspended: true } }, cta },
};

export const Duplicate: Story = {
  args: { googleLocation: { ...location, locationState: { hasOwnershipConflict: true } }, cta },
};
