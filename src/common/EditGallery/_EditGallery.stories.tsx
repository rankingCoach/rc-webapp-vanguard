import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { EditGallery } from './EditGallery';

const meta = {
  title: 'Components/EditGallery',
  component: EditGallery,
  args: { photos: [] },
} satisfies Meta<typeof EditGallery>;

export default meta;
type Story = StoryObj<typeof meta>;

export const EmptyGallery: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Photo gallery')).toBeVisible();
    await expect(canvasElement.querySelector('[data-slot="gallery"]')).toBeInTheDocument();
  },
};
