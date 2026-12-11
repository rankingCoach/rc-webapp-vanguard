import { mapStorybookActionToProps } from '@test-utils/map-storybook-action-to-props';
import React from 'react';
import { Discrepancy, DiscrepancyDivergencyType, DiscrepancyProps } from '../Discrepancy';
import { defaultProps, type Story } from './_Discrepancy.default';

export default {};

export const PostalAddressDiscrepancy: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Your Profile',
      directoryLabel: 'Directory',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.POSTAL_ADDRESS,
        dataOnLocation: {
          formattedAddress: '123 Main Street, Suite 100, New York, NY 10001, USA',
          objectType: 'App_Domain_Common_Entities_Address_PostalAddress',
        } as any,
        dataOnDirectory: {
          formattedAddress: '123 Main St, New York, NY 10001',
          objectType: 'App_Domain_Common_Entities_Address_PostalAddress',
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
