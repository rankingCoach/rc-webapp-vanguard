import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { PresenceInsightsBodyPlaceholder } from './PresenceInsightsBodyPlaceholder';
import styles from './PresenceInsightsBodyPlaceholder.module.scss';

const meta = {
  title: 'Components/PresenceInsightsBodyPlaceholder',
  component: PresenceInsightsBodyPlaceholder,
} satisfies Meta<typeof PresenceInsightsBodyPlaceholder>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByTestId('Skeleton')).toHaveLength(4);
  },
};

export const HostlessPlaceholderPaint: Story = {
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement }) => {
    const placeholder = canvasElement.querySelector<HTMLElement>(`.${styles.bodyPlaceholder}`)!;
    const read = () => getComputedStyle(placeholder).backgroundColor;
    const paint = readPresetStyles(read);
    expect(paint.shadcnLight).toBe('oklch(1 0 0)');
    expect(paint.shadcnDark).toBe('oklch(0.145 0 0)');
    placeholder.style.setProperty('--fn-bg', '#123456');
    const hosted = readPresetStyles(read);
    expect(hosted.shadcnLight).toBe(hosted.designLanguageLight);
    expect(hosted.shadcnDark).toBe(hosted.designLanguageDark);
  },
};
