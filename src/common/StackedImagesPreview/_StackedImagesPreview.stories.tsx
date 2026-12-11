import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { StackedImagesPreview } from './StackedImagesPreview';

const images = ['steelblue', 'seagreen', 'sienna'].map((color) => {
  const source = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="100"><rect width="100%" height="100%" fill="${color}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(source)}`;
});

const meta = {
  title: 'Components/StackedImagesPreview',
  component: StackedImagesPreview,
  args: { images, badgeTitle: '3 photos' },
} satisfies Meta<typeof StackedImagesPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Preview: Story = {
  render: (args) => (
    <div style={{ position: 'relative', width: 360, height: 240 }}>
      <StackedImagesPreview {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('img')).toHaveLength(3);
    await expect(within(canvasElement).getByText('3 photos')).toBeVisible();
  },
};
