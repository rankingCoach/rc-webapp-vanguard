import type { Meta, StoryObj } from '@storybook/react-vite';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { CompetitorBusinessPicture } from './CompetitorBusinessPicture';

const meta = {
  title: 'Components/CompetitorBusinessPicture',
  component: CompetitorBusinessPicture,
  args: { name: 'Market Cafe', categoryName: 'Coffee shop' },
  render: (args) => (
    <div style={{ width: 240 }} data-testid="picture-frame">
      <CompetitorBusinessPicture {...args} />
    </div>
  ),
} satisfies Meta<typeof CompetitorBusinessPicture>;
export default meta;
type Story = StoryObj<typeof meta>;

const classicPicture = (dark: boolean): Story => ({
  ...(dark && { globals: { theme: 'dark' } }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const picture = canvas.getByTestId('picture-frame').firstElementChild!;
    await expect(picture.getBoundingClientRect().height).toBe(135);
    await expect(canvas.getByText('MC')).toBeVisible();
    await expect(canvas.getByText('Market Cafe')).toBeVisible();
    await expectClassicPaint(canvasElement, 'category label');
    const category = canvas.getByText('Coffee shop').parentElement!;
    await expect(category).toHaveStyle({ borderRadius: '999px', height: '22px' });
    await expect(getComputedStyle(category).color).toBe(dark ? 'rgb(246, 249, 252)' : 'rgb(38, 51, 73)');
  },
});

export const Classic: Story = classicPicture(false);
export const Dark: Story = classicPicture(true);

/** A long category ends in "…" and leaves the corner badge its half. */
export const LongCategoryBesideBadge: Story = {
  args: {
    categoryName: 'Zahnärztliche Gemeinschaftspraxis',
    cornerBadge: <span data-testid="corner-badge">Found by us</span>,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const category = canvas.getByText('Zahnärztliche Gemeinschaftspraxis').parentElement!.getBoundingClientRect();
    await expect(category.right).toBeLessThanOrEqual(canvas.getByTestId('corner-badge').getBoundingClientRect().left);
  },
};
