import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { StackedImagesPreview } from './StackedImagesPreview';
import styles from './StackedImagesPreview.module.scss';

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

export const HostlessBadgeAndImagePlaceholders: Story = {
  beforeEach: withoutStorybookTheme,
  render: Preview.render,
  play: ({ canvasElement }) => {
    const badge = canvasElement.querySelector(`.${styles.badgeText}`)!;
    const photos = Array.from(canvasElement.querySelectorAll('img'));
    const paint = readPresetStyles(() => ({
      badge: getComputedStyle(badge).backgroundColor,
      placeholders: photos.map((photo) => getComputedStyle(photo).backgroundColor),
    }));

    for (const [result, surface] of [
      [paint.defaultLookLight, 'oklch(1 0 0)'],
      [paint.defaultLookDark, 'oklch(0.205 0 0)'],
    ] as const) {
      expect.soft(result.badge).toBe(surface);
      expect.soft(result.placeholders).toHaveLength(3);
      expect.soft(result.placeholders).not.toContain('rgba(0, 0, 0, 0)');
    }
  },
};
