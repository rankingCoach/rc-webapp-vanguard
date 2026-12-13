import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { MediaCardSkeleton } from './MediaCardSkeleton';

const meta = {
  title: 'Components/MediaCardSkeleton',
  component: MediaCardSkeleton,
  render: () => (
    <div style={{ display: 'flex', gap: 16 }}>
      <div style={{ width: 160 }} data-testid="elevated-card"><MediaCardSkeleton /></div>
      <div style={{ width: 160 }} data-testid="flat-card"><MediaCardSkeleton surface="flat" /></div>
    </div>
  ),
} satisfies Meta<typeof MediaCardSkeleton>;
export default meta;
type Story = StoryObj<typeof meta>;

const cards = (designLanguage: boolean, theme: 'light' | 'dark'): Story => ({
  globals: { theme },
  beforeEach: () => {
    const { body } = document;
    const previous = body.getAttribute('data-design-language');
    if (designLanguage) body.setAttribute('data-design-language', '');
    else body.removeAttribute('data-design-language');
    return () => {
      if (previous === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previous);
    };
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const elevated = canvas.getByTestId('elevated-card').firstElementChild!;
    const flat = canvas.getByTestId('flat-card').firstElementChild!;
    for (const card of [elevated, flat]) {
      const image = card.firstElementChild!.getBoundingClientRect();
      await expect(image.width).toBe(160);
      await expect(image.height).toBe(image.width);
      await expect(card.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(2);
    }
    await expect(getComputedStyle(flat).boxShadow).toBe('none');
    await expect(getComputedStyle(elevated).backgroundColor).toBe(
      theme === 'dark' ? 'rgb(24, 33, 47)' : 'rgb(255, 255, 255)',
    );
  },
});

export const Classic = cards(false, 'light');
export const DesignLanguage = cards(true, 'light');
export const DesignLanguageDark = cards(true, 'dark');

export const HostlessSkeletonPaint: Story = {
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const elevated = canvas.getByTestId('elevated-card').firstElementChild!;
    const flat = canvas.getByTestId('flat-card').firstElementChild!;
    const read = () => [elevated, flat, elevated.firstElementChild!].map((node) => getComputedStyle(node).backgroundColor);
    const paint = readPresetStyles(read);
    expect(paint.defaultLookLight).toEqual(['oklch(1 0 0)', 'oklch(0.97 0 0)', 'oklch(0.97 0 0)']);
    expect(paint.defaultLookDark).toEqual(['oklch(0.205 0 0)', 'oklch(0.269 0 0)', 'oklch(0.269 0 0)']);

    for (const id of ['elevated-card', 'flat-card']) {
      const wrapper = canvas.getByTestId(id);
      wrapper.style.setProperty('--fn-bg-surface', '#123456');
      wrapper.style.setProperty('--fn-bg-var', '#234567');
      wrapper.style.setProperty('--fn-bg-disabled', '#345678');
    }
    const hosted = readPresetStyles(read);
    expect(hosted.defaultLookLight).toEqual(hosted.designLanguageLight);
    expect(hosted.defaultLookDark).toEqual(hosted.designLanguageDark);
  },
};
