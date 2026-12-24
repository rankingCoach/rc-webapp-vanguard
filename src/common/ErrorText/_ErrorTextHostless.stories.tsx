import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { ErrorText } from './ErrorText';

export default { title: 'Vanguard/ErrorText/Hostless' };

export const ErrorInk: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <ErrorText text="Enter a valid address" />
      <span data-testid="role" style={{ color: 'var(--vgk-role-err-fg)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const target = canvas.getByText('Enter a valid address');
    const role = canvas.getByTestId('role');
    const paint = readPresetStyles(() => getComputedStyle(target).color === getComputedStyle(role).color);
    expect.soft(paint.defaultLookLight).toBe(true);
    expect(paint.defaultLookDark).toBe(true);
  },
};
