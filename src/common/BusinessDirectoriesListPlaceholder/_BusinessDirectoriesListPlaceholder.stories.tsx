import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import {
  BusinessDirectoriesCardsPlaceholder,
  BusinessDirectoriesListPlaceholder,
} from './BusinessDirectoriesListPlaceholder';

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
