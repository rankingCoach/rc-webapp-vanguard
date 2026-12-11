import { mapStorybookActionToProps } from '@test-utils/map-storybook-action-to-props';
import React from 'react';
import { Discrepancy, DiscrepancyDivergencyType, DiscrepancyProps } from '../Discrepancy';
import { defaultProps, type Story } from './_Discrepancy.default';

export default {};

export const WebsiteDiscrepancy: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Your Profile',
      directoryLabel: 'Directory',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.WEBSITE,
        dataOnLocation: {
          domain: {
            needsWww: true,
            name: 'example.com',
            path: '/en',
            objectType: 'App_Domain_Seo_Entities_Domains_Domain',
          },
          objectType: 'App_Domain_Seo_Entities_Website',
        } as any,
        dataOnDirectory: {
          domain: {
            needsWww: false,
            name: 'example.com',
            path: '',
            objectType: 'App_Domain_Seo_Entities_Domains_Domain',
          },
          objectType: 'App_Domain_Seo_Entities_Website',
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
