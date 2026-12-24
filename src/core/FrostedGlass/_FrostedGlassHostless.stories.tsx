import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { FrostedGlass } from './FrostedGlass';

export default { title: 'Vanguard/FrostedGlass/Hostless' };

export const GlassSurface: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <FrostedGlass testId="glass">Overlay content</FrostedGlass>
      <span data-testid="role" style={{ backgroundColor: 'color-mix(in srgb, var(--vgk-role-surface) 30%, transparent)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const target = canvas.getByTestId('glass');
    const role = canvas.getByTestId('role');
    const paint = readPresetStyles(() => getComputedStyle(target).backgroundColor === getComputedStyle(role).backgroundColor);
    expect.soft(paint.defaultLookLight).toBe(true);
    expect(paint.defaultLookDark).toBe(true);
  },
};
