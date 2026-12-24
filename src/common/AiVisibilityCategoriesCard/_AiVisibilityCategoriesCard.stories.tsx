import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent as browserEvents } from '@test-utils/storybook-browser-events';
import { expectClassicPaint, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, fn, waitFor, within } from 'storybook/test';
import { AiVisibilityCategoriesCard } from './AiVisibilityCategoriesCard';
import styles from './AiVisibilityCategoriesCard.module.scss';

const meta = {
  title: 'Components/AiVisibilityCategoriesCard',
  component: AiVisibilityCategoriesCard,
  args: { title: 'Visibility', description: 'Category description', score: 60, summary: 'Category summary' },
} satisfies Meta<typeof AiVisibilityCategoriesCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Once the score has counted up: Classic and the empty attribute paint the same. */
const expectCardPaint = async (canvasElement: HTMLElement, state: string) => {
  await within(canvasElement).findByText('60');
  await waitFor(() => expect(canvasElement.getAnimations({ subtree: true })).toHaveLength(0), { timeout: 3000 });
  await expectClassicPaint(canvasElement, state);
};

export const Classic: Story = {
  args: { recommendationsCount: 3, onRecommendationsClick: fn() },
  play: async ({ canvasElement }) => {
    await expectCardPaint(canvasElement, 'light');
    const button = within(canvasElement).getByTestId('ai-visibility-category-recommendations');
    await browserEvents.tab();
    await expect(button).toHaveFocus();
    await expect(getComputedStyle(button).boxShadow).not.toBe('none');
    await expectClassicPaint(button, 'focused');
  },
};

export const Dark: Story = {
  args: Classic.args,
  globals: { theme: 'dark' },
  play: ({ canvasElement }) => expectCardPaint(canvasElement, 'dark'),
};

export const HostlessCategoryCard: Story = {
  beforeEach: withoutStorybookTheme,
  play: async ({ canvasElement }) => {
    const card = canvasElement.querySelector(`.${styles.card}`)!;
    const paint = readPresetStyles(() => getComputedStyle(card).backgroundColor);
    expect(paint.defaultLookLight).toBe('oklch(1 0 0)');
    expect(paint.defaultLookDark).toBe('oklch(0.205 0 0)');
    await expectCardPaint(canvasElement, 'no host theme');
  },
};
