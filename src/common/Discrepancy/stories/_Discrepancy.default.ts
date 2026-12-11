import type { StoryObj } from '@storybook/react';
import { Discrepancy, DiscrepancyProps } from '../Discrepancy';

export type Story = StoryObj<typeof Discrepancy>;

export const defaultProps: DiscrepancyProps = {
  onSelection: (value) => {},
  locationLabel: '',
  directoryLabel: '',
  divergency: {
    type: undefined,
    dataOnLocation: undefined,
    dataOnDirectory: undefined,
  },
  // No request in stories: no service area lies outside the country.
  checkServiceAreasOutsideCountry: () => Promise.resolve(false),
};
