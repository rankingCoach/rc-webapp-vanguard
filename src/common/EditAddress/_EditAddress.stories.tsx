import type { Meta, StoryObj } from '@storybook/react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { EditAddress } from './EditAddress';

const meta = {
  title: 'Vanguard/Common/EditAddress',
  component: EditAddress,
  args: {
    title: 'Edit business type',
    mapTitle: 'Move the marker to pin your exact location',
    testId: 'edit-business-address',
    children: <label>Business address <input defaultValue="12 Market Street" /></label>,
    savingInProgress: false,
    savable: true,
    onSave: fn(),
    onCancel: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof EditAddress>;
export default meta;
type Story = StoryObj<typeof meta>;

export const AddressForm: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByLabelText('Business address')).toHaveValue('12 Market Street');
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await expect(args.onSave).toHaveBeenCalledOnce();
  },
};

export const AddressConfirmationMap: Story = {
  args: {
    mode: 'map',
    title: 'Confirm your business address',
    saveLabel: 'Confirm business address',
    children: <div>Map preview</div>,
    savable: false,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(args.mapTitle)).toBeVisible();
    await expect(canvas.getByText('Map preview')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Confirm business address' })).toBeDisabled();
  },
};
