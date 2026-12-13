import type { Meta, StoryObj } from '@storybook/react';
import { expect, within } from 'storybook/test';

import { PhoneNumbers } from './PhoneNumbers';

const meta = {
  title: 'Vanguard/Common/PhoneNumbers',
  component: PhoneNumbers,
  args: {
    labels: {
      title: 'Business phone numbers', edit: 'Edit business phone numbers',
      primary: 'Main number', additional: 'Additional phone number', mobile: 'Mobile phone',
      fax: 'Fax', whatsapp: 'WhatsApp', sms: 'SMS',
    },
    numbers: { primary: '+1 555 0100', mobile: '+1 555 0101' },
  },
} satisfies Meta<typeof PhoneNumbers>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Classic: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('+1 555 0100')).toBeVisible();
    await expect(canvas.queryByText('Main number')).not.toBeInTheDocument();
  },
};

export const DesignLanguage: Story = {
  beforeEach: () => {
    const previous = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      if (previous === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previous);
    };
  },
  globals: { theme: 'dark' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('business-profile-phone-numbers-icon-phone-kind')).toHaveTextContent('Main number');
    await expect(canvas.getByTestId('business-profile-phone-numbers-icon-mobile-kind')).toHaveTextContent('Mobile phone');
    await expect(canvas.queryByText('Fax')).not.toBeInTheDocument();
  },
};
