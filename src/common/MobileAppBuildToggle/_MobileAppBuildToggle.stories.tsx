import type { Meta, StoryObj } from '@storybook/react';
import { userEvent as browserUserEvent } from '@test-utils/storybook-browser-events';
import { forEachPaintPalette, renderedGlyphContrast } from '@test-utils/storybook-glyph-paint';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import React from 'react';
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
      expect([paint.defaultLookLight.actual, paint.defaultLookDark.actual]).toEqual([
        paint.defaultLookLight.expected,
        paint.defaultLookDark.expected,
      ]);
    } finally {
      reference.remove();
      dev.style.removeProperty('transition');
    }
  },
};

export const SelectedTintOnLocalSurfaces: Story = {
  beforeEach: withoutStorybookTheme,
  render: (args) => (
    <div data-testid="toggle-surface" style={{ padding: 16 }}>
      <MobileAppBuildToggle {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const surface = canvas.getByTestId('toggle-surface');
    const selected = canvas.getByRole('button', { name: 'Prod' });
    const label = within(selected).getByText('Prod');
    const reference = document.createElement('span');
    reference.style.backgroundColor = 'color-mix(in srgb, currentColor 24%, transparent)';
    surface.append(reference);

    try {
      await forEachPaintPalette(surface, async (palette) => {
        for (const hovered of [false, true]) {
          if (hovered) await browserUserEvent.hover(selected);
          else await browserUserEvent.unhover(selected);
          const scenario = `${palette} / ${hovered ? 'selected hover' : 'selected'}`;
          expect(selected.matches(':hover')).toBe(hovered);
          expect.soft(getComputedStyle(selected).backgroundColor, scenario).toBe(getComputedStyle(reference).backgroundColor);
          expect.soft(getComputedStyle(selected).color, scenario).toBe(getComputedStyle(reference).color);
          expect.soft(await renderedGlyphContrast(label), scenario).toBeGreaterThanOrEqual(4.5);
        }
      });
    } finally {
      reference.remove();
    }
  },
};
