import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { ListItem } from './ListItem';

export default { title: 'Vanguard/ListItem/Hostless' };

export const BadgeAndSelection: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <ListItem index={0} type="numerical" isComingSoon selected>
      Listing provider
    </ListItem>
  ),
  play: ({ canvasElement }) => {
    const selected = within(canvasElement).getByTestId('iconList');
    const badge = canvasElement.querySelector('[data-slot="list-item-coming-soon"]')!;
    const colors = readPresetStyles(() => {
      const badgeCss = getComputedStyle(badge);
      return {
        badgeFill: badgeCss.backgroundColor !== 'rgba(0, 0, 0, 0)',
        badgeShadow: badgeCss.boxShadow !== 'none',
        selection: getComputedStyle(selected).borderTopWidth === '2px',
      };
    });
    const wanted = { badgeFill: true, badgeShadow: true, selection: true };
    expect.soft(colors.defaultLookLight).toEqual(wanted);
    expect(colors.defaultLookDark).toEqual(wanted);
  },
};
