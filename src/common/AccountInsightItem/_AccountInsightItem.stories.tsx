import { expectClassicPaint, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { AccountInsightItem } from './AccountInsightItem';

const meta = {
  title: 'Components/AccountInsightItem',
  component: AccountInsightItem,
  args: { text: 'Clicks', value: '250', infoText: 'This a a demo info text' },
} satisfies Meta<typeof AccountInsightItem>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Item: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('250')).toBeVisible();
    await expect(canvas.getByText('Clicks')).toBeVisible();
  },
};

export const SummaryFigure: Story = {
  globals: { theme: 'dark' },
  args: { isSummaryFigure: true },
  play: async ({ canvasElement }) => {
    const value = within(canvasElement).getByText('250');
    await expect(value).toHaveAttribute('data-type', 'heading-4');
    await expect(getComputedStyle(value).color).toBe('rgb(246, 249, 252)');
    await expectClassicPaint(canvasElement, 'summary figure, dark');
  },
};

export const HostlessSummaryFigure: Story = {
  args: { isSummaryFigure: true },
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const label = canvas.getByText('Clicks');
    const value = canvas.getByText('250');
    const ink = readPresetStyles(() => [getComputedStyle(label).color, getComputedStyle(value).color]);
    expect(ink.defaultLookLight).toEqual(['oklch(0.556 0 0)', 'oklch(0.145 0 0)']);
    expect(ink.defaultLookDark).toEqual(['oklch(0.708 0 0)', 'oklch(0.985 0 0)']);
  },
};
