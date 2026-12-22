import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { ListingServiceConnectionDetails } from './ListingServiceConnectionDetails';
import styles from './ListingServiceConnectionDetails.module.scss';

export default { title: 'Vanguard/ListingServiceConnectionDetails/Hostless' };

export const ListingBorder: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <ListingServiceConnectionDetails
        onConnectClick={() => undefined}
        listingServiceTitleConfig={{ title: 'Google Business Profile', avatarIcon: 'gmb', hasListingService: true, getDisconnectAction: () => undefined }}
      />
      <span data-testid="role" style={{ borderTopColor: 'var(--vgk-role-line)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const target = canvasElement.querySelector(`.${styles.listingContainer}`)!;
    const role = canvas.getByTestId('role');
    const paint = readPresetStyles(() => getComputedStyle(target).borderTopStyle === 'solid' && getComputedStyle(target).borderTopColor === getComputedStyle(role).borderTopColor);
    expect.soft(paint.defaultLookLight).toBe(true);
    expect(paint.defaultLookDark).toBe(true);
  },
};
