import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { AiVisibilityUpsellTriggerSmall } from './AiVisibilityUpsellTriggerSmall';
import styles from './AiVisibilityUpsellTriggerSmall.module.scss';

const meta = {
  title: 'Components/AiVisibilityUpsellTriggerSmall',
  component: AiVisibilityUpsellTriggerSmall,
  args: { hasUpgrades: true, onUpgrade: fn() },
} satisfies Meta<typeof AiVisibilityUpsellTriggerSmall>;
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
    const button = within(canvasElement).getByRole('button', { name: 'Upgrade now' });
    await expect(button).toBeVisible();
    await userEvent.click(button);
    await expect(args.onUpgrade).toHaveBeenCalledOnce();
  },
};
export const DesignLanguage: Story = {
  ...Classic,
  beforeEach: look(true),
  globals: { theme: 'dark' },
  args: { onUpgrade: fn() },
};

export const HostlessUpsellPaint: Story = {
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement }) => {
    const message = within(canvasElement).getByText('Get more searches, recurring analysis and history tracking');
    const banner = message.closest(`.${styles.upsellTriggerSmall}`)!;
    const paint = readPresetStyles(() => ({
      fill: getComputedStyle(banner).backgroundColor,
      shadow: getComputedStyle(banner).boxShadow,
      ink: getComputedStyle(message).color,
    }));
    expect(paint.defaultLookLight.fill).toBe('oklch(0.205 0 0)');
    expect(paint.defaultLookLight.ink).toBe('oklch(1 0 0)');
    expect(paint.defaultLookDark.fill).toBe('oklch(0.922 0 0)');
    expect(paint.defaultLookDark.ink).toBe('oklch(0.205 0 0)');
    expect(paint.defaultLookLight.shadow).not.toBe('none');
    expect(paint.defaultLookDark.shadow).not.toBe('none');
  },
};
