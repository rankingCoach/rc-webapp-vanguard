import type { Meta, StoryObj } from '@storybook/react';
import { expectClassicPaint, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { BudgetUsageSlider, type BudgetRangeType } from './BudgetUsageSlider';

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
    const amount = canvas.getByText('EUR 11');
    await expect(amount).toHaveAttribute('data-type', 'heading-3');
    await expect(amount).toHaveStyle({ marginBottom: '16px' });
    slider.blur();
    await waitFor(() => expect(canvasElement.getAnimations({ subtree: true })).toHaveLength(0));
    await expectClassicPaint(canvasElement, 'budget');
  },
};

export const BudgetDark: Story = { ...Budget, globals: { theme: 'dark' } };

const hostless = (theme: 'light' | 'dark'): Story => ({
  globals: { theme },
  beforeEach: () => {
    const previous = document.body.getAttribute('data-design-language');
    const sheet = [...document.styleSheets].find((item) =>
      item.ownerNode instanceof HTMLStyleElement &&
      item.ownerNode.dataset.viteDevId?.endsWith('/.storybook/theming.css'),
    );
    if (!sheet) throw new Error('Missing Storybook host theme');
    const restoreTheme = withoutStorybookTheme();
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      restoreTheme();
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


const classicRange = () => {
  const previous = document.body.getAttribute('data-design-language');
  const browserWindow: Window & { TranslationsData?: Record<string, string> } = window;
  const translations = browserWindow.TranslationsData;
  document.body.removeAttribute('data-design-language');
  browserWindow.TranslationsData = { ...translations, 'budget.range.fixture': 'Translated budget range' };
  return () => {
    browserWindow.TranslationsData = translations;
    if (previous !== null) document.body.setAttribute('data-design-language', previous);
  };
};

export const ClassicTranslatedRange: Story = {
  beforeEach: classicRange,
  args: { scale: { min: 1, max: 30, segments: [{ min: 1, max: 8, type: 'tooLow', label: 'budget.range.fixture' }] } },
  play: async ({ canvasElement }) => {
    const segment = canvasElement.querySelector<HTMLElement>('[data-budget-range="tooLow"]')!;
    await userEvent.hover(segment.querySelector<HTMLElement>('[data-slot="popover-trigger"]')!);
    const message = await within(document.body).findByText('Translated budget range');
    const ink = getComputedStyle(message).color;
    const baseline = message.cloneNode(true) as HTMLElement;
    baseline.style.color = 'var(--fn-fg-on-dark)';
    message.replaceWith(baseline);
    try {
      expect(ink).toBe(getComputedStyle(baseline).color);
    } finally {
      baseline.replaceWith(message);
    }
  },
};

export const ClassicZeroAndUnlabelledRanges: Story = {
  beforeEach: classicRange,
  args: { scale: { min: 0, max: 30, segments: [
    { min: 0, max: 10, type: 'tooLow' },
    { min: 10, max: 20, type: 'popular' },
  ] } },
  play: async ({ canvasElement }) => {
    const zero = canvasElement.querySelector<HTMLElement>('[data-budget-range="tooLow"]')!;
    const unlabelled = canvasElement.querySelector('[data-budget-range="popular"]')!;
    // rc's width helper returned 0 for a falsy bound; the recognized range still built its trigger.
    expect(zero.getBoundingClientRect().width).toBe(0);
    expect(unlabelled.querySelector('[data-slot="popover-trigger"]')).toBeInTheDocument();
  },
};


export const ClassicUnknownRangeType: Story = {
  beforeEach: classicRange,
  args: { scale: { min: 1, max: 30, segments: [
    // The rc adapter forwards the raw service string at runtime.
    { min: 2, max: 10, type: 'something-else' as BudgetRangeType },
  ] } },
  render: (args) => (
    <>
      <style>{':root { --n100: #f6f9fc; --n400: #869cc0; }'}</style>
      <BudgetUsageSlider {...args} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const segment = canvasElement.querySelector<HTMLElement>('[data-budget-range="something-else"]')!;
    const stripe = segment.querySelector<HTMLElement>('[data-budget-stripe]')!;
    expect(getComputedStyle(segment).backgroundColor).toBe('rgb(246, 249, 252)');
    expect(getComputedStyle(stripe).backgroundImage).toBe(
      'repeating-linear-gradient(135deg, rgb(134, 156, 192), rgb(134, 156, 192) 1px, rgba(0, 0, 0, 0) 2px, rgba(0, 0, 0, 0) 4px)',
    );
    expect(getComputedStyle(stripe).opacity).toBe('0.5');
  },
};
