import type { Meta, StoryObj } from '@storybook/react';
import { expect, waitFor, within } from 'storybook/test';
import { AiVisibilityLoading } from './AiVisibilityLoading';

const meta = {
  title: 'Vanguard/Common/AiVisibilityLoading',
  component: AiVisibilityLoading,
  args: { title: 'AI Visibility', description: 'See how AI describes your business.' },
} satisfies Meta<typeof AiVisibilityLoading>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const placeholders = canvas.getAllByTestId('Skeleton');
    await expect(canvas.getByText('AI Visibility')).toBeInTheDocument();
    await expect(placeholders).toHaveLength(13);
    await expect(getComputedStyle(placeholders[0]).height).toBe('180px');
    await expect(getComputedStyle(placeholders[12]).height).toBe('300px');
  },
};

export const Dark: Story = {
  globals: { theme: 'dark' },
  play: async ({ canvasElement }) => {
    const placeholders = within(canvasElement).getAllByTestId('Skeleton');
    const transparent = 'rgba(0, 0, 0, 0)';
    await waitFor(async () => {
      await expect(document.documentElement).toHaveAttribute('data-color-scheme', 'dark');
      await expect(getComputedStyle(placeholders[0]).backgroundColor).not.toBe(transparent);
    });
    await expect(placeholders).toHaveLength(13);
    await expect(getComputedStyle(placeholders[2]).borderRadius).toBe('12px');
  },
};
