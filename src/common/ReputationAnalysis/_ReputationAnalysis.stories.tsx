import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, fn, userEvent, within } from 'storybook/test';
import { ReputationAnalysis } from './ReputationAnalysis';
import styles from './ReputationAnalysis.module.scss';

const meta = {
  title: 'Components/ReputationAnalysis',
  component: ReputationAnalysis,
  args: { state: 'ready', topic: <p>Customers praise the prompt service.</p>, onViewInsights: fn() },
} satisfies Meta<typeof ReputationAnalysis>;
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
    await expect(canvas.getByText('Customers praise the prompt service.')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'View insights' }));
    await expect(args.onViewInsights).toHaveBeenCalledOnce();
  },
};
export const DesignLanguage: Story = {
  ...Classic,
  beforeEach: look(true),
  globals: { theme: 'dark' },
  args: { layout: 'cards', onViewInsights: fn() },
};

export const HostlessTitlePaint: Story = {
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement }) => {
    const root = canvasElement.querySelector<HTMLElement>(`.${styles.container}`)!;
    const title = root.querySelector(`.${styles.title}`)!;
    const read = () => getComputedStyle(title).backgroundImage;
    const paint = readPresetStyles(read);
    expect(paint.defaultLookLight).toContain('oklch(0.145 0 0) 2.85%, oklch(0.556 0 0) 98.54%');
    expect(paint.defaultLookDark).toContain('oklch(0.985 0 0) 2.85%, oklch(0.708 0 0) 98.54%');
    root.style.setProperty('--fn-fg', '#123456');
    root.style.setProperty('--fn-fg-lightest', '#234567');
    const hosted = readPresetStyles(read);
    expect(hosted.defaultLookLight).toBe(hosted.designLanguageLight);
    expect(hosted.defaultLookDark).toBe(hosted.designLanguageDark);
  },
};
