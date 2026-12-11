import { mapStorybookActionToProps } from '@test-utils/map-storybook-action-to-props';
import React from 'react';
import { Discrepancy, DiscrepancyDivergencyType, DiscrepancyProps } from '../Discrepancy';
import { defaultProps, type Story } from './_Discrepancy.default';

export default {};

export const BusinessTypeDiscrepancy: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Your Profile',
      directoryLabel: 'Directory',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.BUSINESSTYPE,
        dataOnLocation: {
          type: 'CUSTOMER_AND_BUSINESS_LOCATION',
          objectType: 'App_Domain_Presence_Entities_Locations_Listings_DataDivergencies_BusinessType',
        } as any,
        dataOnDirectory: {
          type: 'CUSTOMER_LOCATION_ONLY',
          objectType: 'App_Domain_Presence_Entities_Locations_Listings_DataDivergencies_BusinessType',
        } as any,
      },
    };
    const propsMock = mapStorybookActionToProps(props as any, storyProps);
    return (
      <div>
        <Discrepancy {...propsMock} />
      </div>
    );
  },
};
