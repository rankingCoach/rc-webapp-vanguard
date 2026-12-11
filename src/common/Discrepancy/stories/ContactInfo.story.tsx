import { mapStorybookActionToProps } from '@test-utils/map-storybook-action-to-props';
import React from 'react';
import {
  Discrepancy,
  DiscrepancyDivergencyType,
  DiscrepancyPhoneNumberScope,
  DiscrepancyPhoneNumberType,
  DiscrepancyProps,
} from '../Discrepancy';
import { defaultProps, type Story } from './_Discrepancy.default';

export default {};

const PHONE_OBJ_TYPE = 'App_Domain_Common_Entities_ContactInfos_PhoneNumber';
const EMAIL_OBJ_TYPE = 'App_Domain_Common_Entities_ContactInfos_Email';
const CONTACT_INFOS_OBJ_TYPE = 'App_Domain_Common_Entities_ContactInfos_ContactInfos';

export const ContactInfoDiscrepancy: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Your Profile',
      directoryLabel: 'Directory',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.CONTACTINFOS,
        dataOnLocation: {
          elements: [
            { scope: 'BUSINESS', value: 'contact@mybusiness.com', objectType: EMAIL_OBJ_TYPE },
            { scope: DiscrepancyPhoneNumberScope.PHONE, value: '+1-555-123-4567', objectType: PHONE_OBJ_TYPE },
            {
              scope: DiscrepancyPhoneNumberScope.ADDITIONALPHONE,
              value: '+1-555-555-6666',
              objectType: PHONE_OBJ_TYPE,
            },
            { scope: DiscrepancyPhoneNumberScope.MOBILEPHONE, value: '+1-555-111-2222', objectType: PHONE_OBJ_TYPE },
            { scope: DiscrepancyPhoneNumberScope.WHATSAPP, value: '+1-555-777-8889', objectType: PHONE_OBJ_TYPE },
          ],
          objectType: CONTACT_INFOS_OBJ_TYPE,
        } as any,
        dataOnDirectory: {
          elements: [
            { scope: 'BUSINESS', value: 'contact@mybusiness.com', objectType: EMAIL_OBJ_TYPE },
            { scope: DiscrepancyPhoneNumberScope.PHONE, value: '+1-555-123-4543', objectType: PHONE_OBJ_TYPE },
            {
              scope: DiscrepancyPhoneNumberScope.ADDITIONALPHONE,
              value: '+1-555-555-6666',
              objectType: PHONE_OBJ_TYPE,
            },
            { scope: DiscrepancyPhoneNumberScope.WHATSAPP, value: '+1-555-777-8888', objectType: PHONE_OBJ_TYPE },
          ],
          objectType: CONTACT_INFOS_OBJ_TYPE,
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

export const ContactInfoDiscrepancyMissingDataOnLocation: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Your Profile',
      directoryLabel: 'Directory',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.CONTACTINFOS,
        dataOnLocation: {
          elements: [
            { scope: DiscrepancyPhoneNumberScope.PHONE, value: '+1-555-123-4567', objectType: PHONE_OBJ_TYPE },
            {
              scope: DiscrepancyPhoneNumberScope.ADDITIONALPHONE,
              value: '+1-555-555-6666',
              objectType: PHONE_OBJ_TYPE,
            },
            { scope: DiscrepancyPhoneNumberScope.MOBILEPHONE, value: '+1-555-111-2222', objectType: PHONE_OBJ_TYPE },
          ],
          objectType: CONTACT_INFOS_OBJ_TYPE,
        } as any,
        dataOnDirectory: {
          elements: [
            { scope: 'BUSINESS', value: 'contact@mybusiness.com', objectType: EMAIL_OBJ_TYPE },
            { scope: DiscrepancyPhoneNumberScope.PHONE, value: '+1-555-123-4543', objectType: PHONE_OBJ_TYPE },
            {
              scope: DiscrepancyPhoneNumberScope.ADDITIONALPHONE,
              value: '+1-555-555-6666',
              objectType: PHONE_OBJ_TYPE,
            },
            { scope: DiscrepancyPhoneNumberScope.WHATSAPP, value: '+1-555-777-8888', objectType: PHONE_OBJ_TYPE },
          ],
          objectType: CONTACT_INFOS_OBJ_TYPE,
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

export const ContactInfoDiscrepancyMissingDataOnDirectory: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Your Profile',
      directoryLabel: 'Directory',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.CONTACTINFOS,
        dataOnLocation: {
          elements: [
            { scope: 'BUSINESS', type: 'EMAIL', value: 'contact@mybusiness.com', objectType: EMAIL_OBJ_TYPE },
            {
              scope: DiscrepancyPhoneNumberScope.PHONE,
              type: DiscrepancyPhoneNumberType.PHONE,
              value: '+1-555-123-4567',
              objectType: PHONE_OBJ_TYPE,
            },
            {
              scope: DiscrepancyPhoneNumberScope.ADDITIONALPHONE,
              type: DiscrepancyPhoneNumberType.PHONE,
              value: '+1-555-555-6666',
              objectType: PHONE_OBJ_TYPE,
            },
            {
              scope: DiscrepancyPhoneNumberScope.MOBILEPHONE,
              type: DiscrepancyPhoneNumberType.PHONE,
              value: '+1-555-111-2222',
              objectType: PHONE_OBJ_TYPE,
            },
            {
              scope: DiscrepancyPhoneNumberScope.WHATSAPP,
              type: DiscrepancyPhoneNumberType.PHONE,
              value: '+1-555-777-8889',
              objectType: PHONE_OBJ_TYPE,
            },
          ],
          objectType: CONTACT_INFOS_OBJ_TYPE,
        } as any,
        dataOnDirectory: {
          elements: [
            { scope: 'BUSINESS', type: 'EMAIL', value: 'contact@mybusiness.com', objectType: EMAIL_OBJ_TYPE },
            {
              scope: DiscrepancyPhoneNumberScope.PHONE,
              type: DiscrepancyPhoneNumberType.PHONE,
              value: '+1-555-123-4543',
              objectType: PHONE_OBJ_TYPE,
            },
            {
              scope: DiscrepancyPhoneNumberScope.ADDITIONALPHONE,
              type: DiscrepancyPhoneNumberType.PHONE,
              value: '+1-555-555-6666',
              objectType: PHONE_OBJ_TYPE,
            },
          ],
          objectType: CONTACT_INFOS_OBJ_TYPE,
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

export const ContactInfoDiscrepancyNoDataOnDirectory: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Your Profile',
      directoryLabel: 'Directory',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.CONTACTINFOS,
        dataOnLocation: {
          elements: [
            { type: 'EMAIL', scope: 'BUSINESS', value: 'contact@mybusiness.com', objectType: EMAIL_OBJ_TYPE },
            {
              type: DiscrepancyPhoneNumberType.PHONE,
              scope: DiscrepancyPhoneNumberScope.PHONE,
              value: '+1-555-123-4567',
              objectType: PHONE_OBJ_TYPE,
            },
            {
              type: DiscrepancyPhoneNumberType.PHONE,
              scope: DiscrepancyPhoneNumberScope.ADDITIONALPHONE,
              value: '+1-555-555-6666',
              objectType: PHONE_OBJ_TYPE,
            },
            {
              type: DiscrepancyPhoneNumberType.PHONE,
              scope: DiscrepancyPhoneNumberScope.MOBILEPHONE,
              value: '+1-555-111-2222',
              objectType: PHONE_OBJ_TYPE,
            },
            {
              type: DiscrepancyPhoneNumberType.PHONE,
              scope: DiscrepancyPhoneNumberScope.WHATSAPP,
              value: '+1-555-777-8889',
              objectType: PHONE_OBJ_TYPE,
            },
          ],
          objectType: CONTACT_INFOS_OBJ_TYPE,
        } as any,
        dataOnDirectory: { elements: [], objectType: CONTACT_INFOS_OBJ_TYPE } as any,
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
export const ContactInfoDiscrepancySpecialCase: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Your Profile',
      directoryLabel: 'Directory',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.CONTACTINFOS,
        dataOnLocation: {
          elements: [
            {
              type: DiscrepancyPhoneNumberType.PHONE,
              scope: DiscrepancyPhoneNumberScope.PHONE,
              value: '+1-555-123-4567',
              objectType: PHONE_OBJ_TYPE,
            },
            {
              type: DiscrepancyPhoneNumberType.PHONE,
              scope: DiscrepancyPhoneNumberScope.ADDITIONALPHONE,
              value: '+1-555-555-6667',
              objectType: PHONE_OBJ_TYPE,
            },
            {
              type: DiscrepancyPhoneNumberType.PHONE,
              scope: DiscrepancyPhoneNumberScope.MOBILEPHONE,
              value: '+1-555-111-2222',
              objectType: PHONE_OBJ_TYPE,
            },
            {
              type: DiscrepancyPhoneNumberType.PHONE,
              scope: DiscrepancyPhoneNumberScope.WHATSAPP,
              value: '+1-555-777-8889',
              objectType: PHONE_OBJ_TYPE,
            },
            {
              type: DiscrepancyPhoneNumberType.PHONE,
              scope: DiscrepancyPhoneNumberScope.SMS,
              value: '+1-555-777-8888',
              objectType: PHONE_OBJ_TYPE,
            },
          ],
          objectType: CONTACT_INFOS_OBJ_TYPE,
        } as any,
        dataOnDirectory: {
          elements: [
            {
              type: DiscrepancyPhoneNumberType.PHONE,
              scope: DiscrepancyPhoneNumberScope.PHONE,
              value: '+1-555-123-4567',
              objectType: PHONE_OBJ_TYPE,
            },
            {
              type: DiscrepancyPhoneNumberType.PHONE,
              scope: DiscrepancyPhoneNumberScope.ADDITIONALPHONE,
              value: '+1-555-555-6666',
              objectType: PHONE_OBJ_TYPE,
            },
          ],
          objectType: CONTACT_INFOS_OBJ_TYPE,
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
