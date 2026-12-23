import type { Meta, StoryObj } from '@storybook/react';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { expect, fn, userEvent, within } from 'storybook/test';

import { Categories } from './Categories';

const meta = {
  title: 'Vanguard/Common/Categories',
  component: Categories,
  args: {
    categories: [{ id: 1, text: 'Bakery' }, { id: 2, text: 'Coffee shop' }],
    labels: {
      title: 'Business categories',
      edit: 'Edit business categories',
      primary: 'Primary category',
      missingTitle: 'Add your business categories',
      missingDescription: ['Categories are mandatory', 'Choose the most specific categories for your business.'],
      missingAction: 'Add your business categories',
    },
  },
} satisfies Meta<typeof Categories>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithCategories: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Bakery')).toBeVisible();
    await expect(canvas.getByTestId('categories-primary-label')).toHaveTextContent('Primary category');
    await expect(canvas.getByText('Coffee shop')).toBeVisible();
    await expect(getComputedStyle(canvas.getByTestId('categories-primary-label')).fontSize).toBe('14px');
    await expectClassicPaint(canvas.getByTestId('categories'), 'with categories');
  },
};

export const Empty: Story = {
  args: { categories: [], onEdit: fn() },
  beforeEach: () => {
    const previous = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      if (previous === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previous);
    };
  },
  globals: { theme: 'dark' },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('categories-missing')).toHaveTextContent('Categories are mandatory');
    await userEvent.click(canvas.getByRole('button', { name: 'Add your business categories' }));
    await expect(args.onEdit).toHaveBeenCalledOnce();
  },
};
