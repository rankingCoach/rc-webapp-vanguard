import { mapStorybookActionToProps } from '@test-utils/map-storybook-action-to-props';
import React from 'react';
import { Discrepancy, DiscrepancyDivergencyType, DiscrepancyProps } from '../Discrepancy';
import { defaultProps, type Story } from './_Discrepancy.default';

export default {};

export const CompanyDiscrepancy: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Your Profile',
      directoryLabel: 'Directory',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.COMPANY,
        dataOnLocation: {
          doingBusinessAsName: "John's Coffee Shop",
          objectType: 'App_Domain_Common_Entities_Company_Company',
        } as any,
        dataOnDirectory: {
          doingBusinessAsName: 'Johns Coffee Shop',
          objectType: 'App_Domain_Common_Entities_Company_Company',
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

// The profile round has not run yet: the location side has no data to compare against Google's — the "Current
// profile" cell shows the "not set yet" placeholder instead of rendering empty.
export const CompanyDiscrepancyMissingDataOnLocation: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Current profile',
      directoryLabel: 'Google Business Profile',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.COMPANY,
        dataOnLocation: {
          doingBusinessAsName: '',
          objectType: 'App_Domain_Common_Entities_Company_Company',
        } as any,
        dataOnDirectory: {
          doingBusinessAsName: "John's Coffee Shop",
          objectType: 'App_Domain_Common_Entities_Company_Company',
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
