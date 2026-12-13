import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import { AiVisibilityCategoriesCard } from './AiVisibilityCategoriesCard';
import styles from './AiVisibilityCategoriesCard.module.scss';

const meta = {
  title: 'Components/AiVisibilityCategoriesCard',
  component: AiVisibilityCategoriesCard,
  args: { title: 'Visibility', description: 'Category description', score: 60, summary: 'Category summary' },
} satisfies Meta<typeof AiVisibilityCategoriesCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const HostlessCategoryCard: Story = {
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement }) => {
    const card = canvasElement.querySelector(`.${styles.card}`)!;
    const paint = readPresetStyles(() => getComputedStyle(card).backgroundColor);
    expect(paint.defaultLookLight).toBe('oklch(1 0 0)');
    expect(paint.defaultLookDark).toBe('oklch(0.205 0 0)');
  },
};
