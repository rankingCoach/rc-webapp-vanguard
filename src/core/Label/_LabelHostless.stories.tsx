import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { Label } from './Label';

export default { title: 'Vanguard/Label/Hostless' };

export const LabelInk: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Label value="Business address" />
      <span data-testid="role" style={{ color: 'var(--vgk-role-fg)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const target = canvas.getByText('Business address');
    const role = canvas.getByTestId('role');
    const paint = readPresetStyles(() => getComputedStyle(target).color === getComputedStyle(role).color);
    expect.soft(paint.defaultLookLight).toBe(true);
    expect(paint.defaultLookDark).toBe(true);
  },
};
