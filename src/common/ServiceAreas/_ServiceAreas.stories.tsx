import type { Meta, StoryObj } from '@storybook/react';
import { expect, within } from 'storybook/test';

import { ServiceAreas } from './ServiceAreas';

const meta = {
  title: 'Vanguard/Common/ServiceAreas',
  component: ServiceAreas,
  args: {
    title: 'Service areas',
    editLabel: 'Edit service area',
    subtitle: 'Local service areas:',
    designLanguageSubtitle: 'Customers in these areas',
    areas: [{ id: 1, name: 'London' }, { id: 2, name: 'Bristol' }],
  },
} satisfies Meta<typeof ServiceAreas>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Local: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Local service areas:')).toBeVisible();
    await expect(canvas.getByText('London')).toBeVisible();
  },
};

export const DesignLanguage: Story = {
  globals: { theme: 'dark' },
  beforeEach: () => {
    const name = 'data-design-language';
    const previous = document.body.getAttribute(name);
    document.body.setAttribute(name, 'default');
    return () => {
      if (previous === null) document.body.removeAttribute(name);
      else document.body.setAttribute(name, previous);
    };
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Customers in these areas')).toBeVisible();
    await expect(canvas.getByText('Bristol')).toBeVisible();
  },
};
