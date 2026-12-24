import type { Meta, StoryObj } from '@storybook/react';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { ServiceAreas } from './ServiceAreas';

const meta = {
  title: 'Vanguard/Common/ServiceAreas',
  component: ServiceAreas,
  args: {
    testId: 'service-areas',
    title: 'Service areas',
    editLabel: 'Edit service area',
    designLanguageSubtitle: 'Customers in these areas',
    areas: [{ id: 1, name: 'London' }, { id: 2, name: 'Bristol' }],
  },
} satisfies Meta<typeof ServiceAreas>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Local: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Customers in these areas')).toBeVisible();
    await expect(canvas.getByText('London')).toBeVisible();
    await expect(canvas.getByText('Bristol')).toBeVisible();
    await expectClassicPaint(canvas.getByTestId('service-areas'), 'areas');
  },
};

export const Dark: Story = { ...Local, globals: { theme: 'dark' } };
