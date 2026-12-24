import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { AiVisibilityCategories } from './AiVisibilityCategories';

const meta = {
  title: 'Components/AiVisibilityCategories',
  component: AiVisibilityCategories,
  args: {
    categories: [
      { id: 'listings', title: 'Listings', description: 'Findable listings', summary: 'Summary', score: 75 },
      { id: 'reviews', title: 'Reviews', description: 'Customer feedback', summary: 'Summary', score: 50, recommendationsCount: 1 },
    ],
    onRecommendationsClick: fn(),
  },
} satisfies Meta<typeof AiVisibilityCategories>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Classic: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('AI visibility categories')).toBeVisible();
    await expect(canvas.getByText('Listings')).toBeVisible();
    await userEvent.click(canvas.getByTestId('ai-visibility-category-recommendations'));
    await expect(args.onRecommendationsClick).toHaveBeenCalledWith('reviews');
  },
};
export const Dark: Story = { ...Classic, globals: { theme: 'dark' } };
