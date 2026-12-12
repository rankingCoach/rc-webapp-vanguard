import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { BudgetUsageSlider } from './BudgetUsageSlider';

const meta = {
  title: 'Vanguard/Common/BudgetUsageSlider',
  component: BudgetUsageSlider,
  args: {
    value: 10,
    formatValue: (value) => `EUR ${value}`,
    loadingLabel: 'Loading',
    unavailableLabel: 'The daily budget cannot be set for this project yet.',
    scale: {
      min: 1,
      max: 30,
      marks: [{ value: 1, label: 'EUR 1' }, { value: 30, label: 'EUR 30' }],
      segments: [
        { min: 1, max: 8, type: 'tooLow', label: 'Below the recommended budget' },
        { min: 8, max: 20, type: 'popular', label: 'Popular budget range' },
        { min: 20, max: 30, type: 'upgrade_limit', label: 'Requires an upgrade' },
      ],
    },
  },
} satisfies Meta<typeof BudgetUsageSlider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Budget: Story = {
  render: function ControlledBudget(args) {
    const [value, setValue] = useState(args.value);
    return <BudgetUsageSlider {...args} value={value} onValueChange={setValue} />;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const slider = canvas.getByRole('slider');
    slider.focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByText('EUR 11')).toBeInTheDocument();
  },
};

const hostless = (theme: 'light' | 'dark'): Story => ({
  globals: { theme },
  beforeEach: () => {
    const previous = document.body.getAttribute('data-design-language');
    const sheet = [...document.styleSheets].find((item) =>
      item.ownerNode instanceof HTMLStyleElement &&
      item.ownerNode.dataset.viteDevId?.endsWith('/.storybook/theming.css'),
    );
    if (!sheet) throw new Error('Missing Storybook host theme');
    const disabled = sheet.disabled;
    sheet.disabled = true;
    document.body.setAttribute('data-design-language', 'shadcn');
    return () => {
      sheet.disabled = disabled;
      if (previous === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previous);
    };
  },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', theme));
    const canvas = within(canvasElement);
    expect(getComputedStyle(canvas.getByTestId('ga-budget-amount')).color)
      .toBe(theme === 'dark' ? 'oklch(0.985 0 0)' : 'oklch(0.145 0 0)');
    const segment = canvasElement.querySelector('[data-budget-range="upgrade_limit"]')!;
    expect(getComputedStyle(segment).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(getComputedStyle(segment.querySelector('[data-budget-stripe]')!).backgroundImage)
      .toContain('repeating-linear-gradient');
  },
});

export const RangeLight = hostless('light');
export const RangeDark = hostless('dark');
