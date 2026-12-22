import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { ListingServiceTitle } from './ListingServiceTitle';

export default { title: 'Vanguard/ListingServiceTitle/Hostless' };

export const PublishedAccountInk: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <ListingServiceTitle avatarIcon="gmb" title="Google" publishedAs="Camille Valette" />
      <span data-testid="role" style={{ color: 'var(--vgk-role-accent)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const target = canvas.getByText('Camille Valette');
    const role = canvas.getByTestId('role');
    const paint = readPresetStyles(() => getComputedStyle(target).color === getComputedStyle(role).color);
    expect.soft(paint.defaultLookLight).toBe(true);
    expect(paint.defaultLookDark).toBe(true);
  },
};
