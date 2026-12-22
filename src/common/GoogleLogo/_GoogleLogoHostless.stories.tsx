import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { GoogleLogo } from './GoogleLogo';

export default { title: 'Vanguard/GoogleLogo/Hostless' };

export const TilePaint: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <GoogleLogo tileSize={44} mark={<span>G</span>} />
      <span data-testid="tile-roles" style={{ color: 'var(--vgk-role-line)', backgroundColor: 'light-dark(var(--vgk-role-background), var(--vgk-role-fg))' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const tile = canvas.getByTestId('google-logo');
    const line = canvas.getByTestId('tile-roles');
    const paint = readPresetStyles(() => ({
      tile: getComputedStyle(tile).backgroundColor === getComputedStyle(line).backgroundColor,
      outline: getComputedStyle(tile).boxShadow.includes(getComputedStyle(line).color),
    }));
    expect.soft(paint.defaultLookLight).toEqual({ tile: true, outline: true });
    expect(paint.defaultLookDark).toEqual({ tile: true, outline: true });
  },
};
