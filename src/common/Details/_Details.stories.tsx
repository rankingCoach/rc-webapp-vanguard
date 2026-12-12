import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { Details } from './Details';

const meta = {
  title: 'Vanguard/Common/Details',
  component: Details,
  args: {
    title: 'Business Details',
    editLabel: 'Edit business details',
    companyName: 'Market Bakery',
    email: 'orders@example.test',
    website: { url: 'https://example.test', secure: true, securityLabel: 'Your domain uses HTTPS.' },
  },
} satisfies Meta<typeof Details>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithWebsite: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('https://example.test')).toBeVisible();
    await userEvent.hover(canvas.getByTestId('business-profile-details-website-security'));
    await waitFor(() => expect(within(document.body).getByText('Your domain uses HTTPS.')).toBeVisible());
  },
};

export const BusinessSummary: Story = {
  args: { type: 'businessSummary' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Market Bakery')).toBeVisible();
    await expect(canvas.queryByText('https://example.test')).not.toBeInTheDocument();
  },
};
