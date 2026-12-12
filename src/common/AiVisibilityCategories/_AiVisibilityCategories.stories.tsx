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

const look = (enabled: boolean) => () => {
  const { body } = document;
  const previous = body.getAttribute('data-design-language');
  if (enabled) body.setAttribute('data-design-language', '');
  else body.removeAttribute('data-design-language');
  return () => {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
  };
};

export const Classic: Story = {
  beforeEach: look(false),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('AI visibility categories')).toBeVisible();
    await expect(canvas.getByText('Listings')).toBeVisible();
    await userEvent.click(canvas.getByTestId('ai-visibility-category-recommendations'));
    await expect(args.onRecommendationsClick).toHaveBeenCalledWith('reviews');
  },
};
export const DesignLanguage: Story = { ...Classic, beforeEach: look(true), globals: { theme: 'dark' } };
