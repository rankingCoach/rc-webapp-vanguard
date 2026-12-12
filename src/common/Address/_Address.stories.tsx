import type { Meta, StoryObj } from '@storybook/react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { Address } from './Address';

const meta = {
  title: 'Vanguard/Common/Address',
  component: Address,
  args: {
    title: 'Business type',
    editLabel: 'Edit business type',
    serveModelLabel: 'Customers come to us',
    visibilityLabel: 'Address shown on Google Maps and in directories',
    formattedAddress: '12 Market Street',
  },
} satisfies Meta<typeof Address>;
export default meta;
type Story = StoryObj<typeof meta>;

export const BusinessSummary: Story = {
  args: { type: 'businessSummary', map: <div>Map preview</div>, onEdit: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('business-profile-address-editable-card-geocode')).toHaveTextContent('Map preview');
    await userEvent.click(canvas.getByRole('button'));
    await expect(args.onEdit).toHaveBeenCalledOnce();
  },
};

export const Hidden: Story = {
  args: { isAddressHidden: true, visibilityLabel: 'Address hidden on Google Maps and in directories' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Address hidden on Google Maps and in directories')).toBeVisible();
    await expect(canvas.queryByRole('button')).not.toBeInTheDocument();
  },
};
