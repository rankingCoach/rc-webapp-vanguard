import type { Meta, StoryObj } from '@storybook/react';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { page } from '@test-utils/storybook-browser-events';
import { expect, waitFor, within } from 'storybook/test';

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
    await expect(canvas.getByTestId('business-profile-phone-numbers-icon-phone-kind')).toHaveTextContent('Main number');
    await expect(canvas.getByTestId('business-profile-phone-numbers-icon-mobile-kind')).toHaveTextContent('Mobile phone');
    await expect(canvas.queryByText('Fax')).not.toBeInTheDocument();
    await expectClassicPaint(canvas.getByTestId('business-profile-phone-numbers'), 'numbers');
  },
};

export const Dark: Story = { ...Classic, globals: { theme: 'dark' } };

/** A long translated label wraps before the number does, and nothing leaves the card. */
export const PhoneLongTexts: Story = {
  args: {
    labels: {
      title: 'Geschäftliche Telefonnummern', edit: 'Geschäftliche Telefonnummern bearbeiten',
      primary: 'Hauptrufnummer', additional: 'Zusätzliche Telefonnummer', mobile: 'Mobiltelefonnummer',
      fax: 'Faxnummer', whatsapp: 'WhatsApp', sms: 'SMS',
    },
    numbers: { primary: '+49 30 1234567890', additional: '+49 221 987654', mobile: '+49 151 12345678' },
  },
  play: async ({ canvasElement }) => {
    const { innerWidth, innerHeight } = window;
    await page.viewport(360, 844);
    try {
      const canvas = within(canvasElement);
      const card = canvas.getByTestId('business-profile-phone-numbers');
      // the card eases into its phone padding
      await waitFor(() => expect(card.getAnimations({ subtree: true })).toHaveLength(0));
      const height = (testId: string) => canvas.getByTestId(testId).getBoundingClientRect().height;
      await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
      await expect(height('business-profile-phone-numbers-icon-phone-secondary')).toBe(
        height('business-profile-phone-numbers-icon-phone'),
      );
      await expectClassicPaint(card, 'numbers on a phone');
    } finally {
      await page.viewport(innerWidth, innerHeight);
    }
  },
};
