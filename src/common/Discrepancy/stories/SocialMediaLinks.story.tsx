import { mapStorybookActionToProps } from '@test-utils/map-storybook-action-to-props';
import React from 'react';
import { Discrepancy, DiscrepancyDivergencyType, DiscrepancyProps } from '../Discrepancy';
import { defaultProps, type Story } from './_Discrepancy.default';

export default {};

const LINK_OBJ_TYPE = 'App_Domain_Presence_Entities_Locations_SocialMediaLinks_SocialMediaLink';
const LINKS_OBJ_TYPE = 'App_Domain_Presence_Entities_Locations_SocialMediaLinks_SocialMediaLinks';

const emptyElements = { elements: [], objectType: LINKS_OBJ_TYPE };

export const SocialMediaLinksDiscrepancy: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Your Profile',
      directoryLabel: 'Directory',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.SOCIALMEDIALINKS,
        dataOnLocation: {
          elements: [
            {
              network: 'Facebook',
              url: 'https://facebook.com/mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Instagram',
              url: 'https://instagram.com/mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Twitter',
              url: 'https://twitter.com/directorybusiness3',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'TikTok',
              url: 'https://tiktok.com/@directorybusiness4',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Pinterest',
              url: 'https://pinterest.com/business',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'LinkedIn',
              url: 'https://linkedin.com/company/mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'YouTube',
              url: 'https://youtube.com/@mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
          ],
          objectType: LINKS_OBJ_TYPE,
        } as any,
        dataOnDirectory: {
          elements: [
            {
              network: 'Facebook',
              url: 'https://facebook.com/mybusiness1',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Instagram',
              url: 'https://instagram.com/mybusiness2',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Twitter',
              url: 'https://twitter.com/directorybusiness',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'TikTok',
              url: 'https://tiktok.com/@directorybusiness',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Pinterest',
              url: 'https://pinterest.com/business',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'LinkedIn',
              url: 'https://linkedin.com/company/mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'YouTube',
              url: 'https://youtube.com/@mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
          ],
          objectType: LINKS_OBJ_TYPE,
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

export const SocialMediaLinksDiscrepancyMissingDataOnLocation: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Your Profile',
      directoryLabel: 'Directory',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.SOCIALMEDIALINKS,
        dataOnLocation: {
          elements: [
            {
              network: 'Twitter',
              url: 'https://twitter.com/directorybusiness3',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Pinterest',
              url: 'https://pinterest.com/business',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'LinkedIn',
              url: 'https://linkedin.com/company/mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'YouTube',
              url: 'https://youtube.com/@mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
          ],
          objectType: LINKS_OBJ_TYPE,
        } as any,
        dataOnDirectory: {
          elements: [
            {
              network: 'Facebook',
              url: 'https://facebook.com/mybusiness1',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Instagram',
              url: 'https://instagram.com/mybusiness2',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Twitter',
              url: 'https://twitter.com/directorybusiness',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'TikTok',
              url: 'https://tiktok.com/@directorybusiness',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Pinterest',
              url: 'https://pinterest.com/business',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'LinkedIn',
              url: 'https://linkedin.com/company/mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'YouTube',
              url: 'https://youtube.com/@mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
          ],
          objectType: LINKS_OBJ_TYPE,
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

export const SocialMediaLinksDiscrepancyMissingDataOnDirectory: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Your Profile',
      directoryLabel: 'Directory',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.SOCIALMEDIALINKS,
        dataOnLocation: {
          elements: [
            {
              network: 'Facebook',
              url: 'https://facebook.com/mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Instagram',
              url: 'https://instagram.com/mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Twitter',
              url: 'https://twitter.com/directorybusiness3',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'TikTok',
              url: 'https://tiktok.com/@directorybusiness4',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Pinterest',
              url: 'https://pinterest.com/business',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'LinkedIn',
              url: 'https://linkedin.com/company/mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'YouTube',
              url: 'https://youtube.com/@mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
          ],
          objectType: LINKS_OBJ_TYPE,
        } as any,
        dataOnDirectory: {
          elements: [
            {
              network: 'Twitter',
              url: 'https://twitter.com/directorybusiness',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Pinterest',
              url: 'https://pinterest.com/business',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'LinkedIn',
              url: 'https://linkedin.com/company/mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'YouTube',
              url: 'https://youtube.com/@mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
          ],
          objectType: LINKS_OBJ_TYPE,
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

export const SocialMediaLinksDiscrepancyNoDataOnDirectory: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Your Profile',
      directoryLabel: 'Directory',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.SOCIALMEDIALINKS,
        dataOnLocation: {
          elements: [
            {
              network: 'Facebook',
              url: 'https://facebook.com/mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Instagram',
              url: 'https://instagram.com/mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Twitter',
              url: 'https://twitter.com/directorybusiness3',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'TikTok',
              url: 'https://tiktok.com/@directorybusiness4',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Pinterest',
              url: 'https://pinterest.com/business',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'LinkedIn',
              url: 'https://linkedin.com/company/mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'YouTube',
              url: 'https://youtube.com/@mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
          ],
          objectType: LINKS_OBJ_TYPE,
        } as any,
        dataOnDirectory: { ...emptyElements } as any,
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

// data on directory is the same as on location, on location there is extra data
export const SocialMediaLinksDiscrepancySpecialCase: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Your Profile',
      directoryLabel: 'Directory',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.SOCIALMEDIALINKS,
        dataOnLocation: {
          elements: [
            {
              network: 'Facebook',
              url: 'https://facebook.com/mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Instagram',
              url: 'https://instagram.com/mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Twitter',
              url: 'https://twitter.com/directorybusiness3',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'TikTok',
              url: 'https://tiktok.com/@directorybusiness4',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Pinterest',
              url: 'https://pinterest.com/business',
              isAddedByUser: false,
              objectType: LINK_OBJ_TYPE,
            },
          ],
          objectType: LINKS_OBJ_TYPE,
        } as any,
        dataOnDirectory: {
          elements: [
            {
              network: 'Facebook',
              url: 'https://facebook.com/mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
            {
              network: 'Instagram',
              url: 'https://instagram.com/mybusiness',
              isAddedByUser: true,
              objectType: LINK_OBJ_TYPE,
            },
          ],
          objectType: LINKS_OBJ_TYPE,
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
