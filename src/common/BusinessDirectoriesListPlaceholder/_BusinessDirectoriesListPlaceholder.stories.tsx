import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import {
  BusinessDirectoriesCardsPlaceholder,
  BusinessDirectoriesListPlaceholder,
} from './BusinessDirectoriesListPlaceholder';

import styles from './BusinessDirectoriesListPlaceHolder.module.scss';

const meta = {
  title: 'Components/BusinessDirectoriesListPlaceholder',
  component: BusinessDirectoriesListPlaceholder,
} satisfies Meta<typeof BusinessDirectoriesListPlaceholder>;

export default meta;
type Story = StoryObj<typeof meta>;

export const BusinessDirectoriesListPlaceholderStory: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTestId('DirectoriesCardList_loading')).toBeVisible();
  },
};

export const Cards: Story = {
  render: () => <BusinessDirectoriesCardsPlaceholder />,
  play: async ({ canvasElement }) => {
    const loading = within(canvasElement).getByTestId('DirectoriesCardList_loading');
    await expect(loading.querySelectorAll('[data-slot="surface-card"]')).toHaveLength(4);
  },
};

export const HostlessListSurfaces: Story = {
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement }) => {
    const card = canvasElement.querySelector(`.${styles.card}`)!;
    const paint = readPresetStyles(() => ({
      fill: getComputedStyle(card).backgroundColor,
      shadow: getComputedStyle(card).boxShadow,
    }));
    expect(paint.defaultLookLight.fill).toBe('oklch(1 0 0)');
    expect(paint.defaultLookDark.fill).toBe('oklch(0.205 0 0)');
    expect(paint.defaultLookLight.shadow).not.toBe('none');
    expect(paint.defaultLookDark.shadow).not.toBe('none');
  },
};
