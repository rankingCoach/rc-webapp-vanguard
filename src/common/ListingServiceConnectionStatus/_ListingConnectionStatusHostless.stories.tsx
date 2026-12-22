import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { ListingServiceConnectionStatus } from './ListingServiceConnectionStatus';

export default { title: 'Vanguard/ListingServiceConnectionStatus/Hostless' };

export const AccountBorders: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <ListingServiceConnectionStatus
        fullName="Camille Valette"
        picture="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAIBRAA7"
      />
      <div data-testid="line-role" style={{ color: 'var(--vgk-role-line)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const avatar = canvas.getByRole('img', { name: 'Camille Valette' });
    const row = canvasElement.querySelector('[data-slot="listing-service-connection-status"]')!;
    const role = canvas.getByTestId('line-role');
    const paint = readPresetStyles(() => ({
      avatar: getComputedStyle(avatar).borderTopStyle === 'solid' && getComputedStyle(avatar).borderTopColor === getComputedStyle(role).color,
      row: getComputedStyle(row).borderBottomStyle === 'solid' && getComputedStyle(row).borderBottomColor === getComputedStyle(role).color,
    }));
    expect.soft(paint.defaultLookLight).toEqual({ avatar: true, row: true });
    expect(paint.defaultLookDark).toEqual({ avatar: true, row: true });
  },
};
