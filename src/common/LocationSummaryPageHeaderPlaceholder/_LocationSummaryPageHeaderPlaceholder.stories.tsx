import type { Meta, StoryObj } from '@storybook/react';
import { expect, waitFor, within } from 'storybook/test';
import {
  LocationSummaryPageHeaderPlaceholderInfoOnCover,
  LocationSummaryPageHeaderPlaceholderShort,
  LocationSummaryPageHeaderPlaceholderTall,
} from './LocationSummaryPageHeaderPlaceholder';

const meta = {
  title: 'Vanguard/Common/LocationSummaryPageHeaderPlaceholder',
  component: LocationSummaryPageHeaderPlaceholderInfoOnCover,
  args: { coverHeightPx: 260 },
} satisfies Meta<typeof LocationSummaryPageHeaderPlaceholderInfoOnCover>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Tall: Story = {
  render: () => <LocationSummaryPageHeaderPlaceholderTall />,
  play: async ({ canvasElement }) => {
    const placeholders = within(canvasElement).getAllByTestId('Skeleton');
    await expect(placeholders).toHaveLength(3);
    await expect(getComputedStyle(placeholders[0]).height).toBe('320px');
  },
};

export const Short: Story = {
  render: () => <LocationSummaryPageHeaderPlaceholderShort />,
  play: async ({ canvasElement }) => {
    const placeholders = within(canvasElement).getAllByTestId('Skeleton');
    await expect(placeholders).toHaveLength(3);
    await expect(getComputedStyle(placeholders[0]).height).toBe('200px');
  },
};

export const InfoOnCoverDark: Story = {
  globals: { theme: 'dark' },
  play: async ({ canvasElement }) => {
    const root = within(canvasElement).getByTestId('LocationSummaryPageHeaderPlaceholder');
    const placeholders = within(root).getAllByTestId('Skeleton');
    const [cover, logo] = placeholders;
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', 'dark'));
    await expect(placeholders).toHaveLength(2);
    await expect(getComputedStyle(cover).height).toBe('260px');
    await expect(getComputedStyle(logo.parentElement!).position).toBe('absolute');
    await expect(getComputedStyle(logo.parentElement!).borderTopColor).toBe('rgb(24, 33, 47)');
  },
};
