import type { Meta, StoryObj } from '@storybook/react';
import { userEvent as browserUserEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, fn, userEvent, within } from 'storybook/test';

import { MobileAppBuildToggle } from './MobileAppBuildToggle';

const meta = {
  title: 'Vanguard/Common/MobileAppBuildToggle',
  component: MobileAppBuildToggle,
  args: { build: 'production', canChooseBuild: true, onBuildChange: fn() },
} satisfies Meta<typeof MobileAppBuildToggle>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Admin: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Prod' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(canvas.getByRole('button', { name: 'Preview' }));
    await expect(args.onBuildChange).toHaveBeenCalledOnce();
    await expect(args.onBuildChange).toHaveBeenCalledWith('preview');
  },
};
export const NoAccess: Story = {
  args: { canChooseBuild: false },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('group')).not.toBeInTheDocument();
  },
};

export const HostlessHover: Story = {
  beforeEach: withoutStorybookTheme,
  play: async ({ canvasElement }) => {
    const dev = within(canvasElement).getByRole('button', { name: 'Dev' });
    const reference = canvasElement.ownerDocument.createElement('span');
    reference.style.backgroundColor = 'color-mix(in srgb, currentColor 12%, transparent)';
    dev.style.transition = 'none';
    dev.append(reference);

    try {
      await browserUserEvent.hover(dev);
      expect(dev.matches(':hover')).toBe(true);
      const paint = readPresetStyles(() => ({
        actual: getComputedStyle(dev).backgroundColor,
        expected: getComputedStyle(reference).backgroundColor,
      }));
      expect([paint.shadcnLight.actual, paint.shadcnDark.actual]).toEqual([
        paint.shadcnLight.expected,
        paint.shadcnDark.expected,
      ]);
    } finally {
      reference.remove();
      dev.style.removeProperty('transition');
    }
  },
};
