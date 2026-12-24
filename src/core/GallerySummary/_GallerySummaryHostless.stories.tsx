import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { GallerySummary } from './GallerySummary';

export default { title: 'Vanguard/GallerySummary/Hostless' };

export const OverflowTile: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <GallerySummary mediaItems={Array.from({ length: 4 }, () => ({
        publicThumbnailUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAIBRAA7',
        objectType: 'MediaItemFile' as const,
      }))} />
      <span data-testid="surface-role" style={{ backgroundColor: 'var(--vgk-role-surface-variant)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const target = canvasElement.querySelector('[data-slot="gallery-summary-more"]')!;
    const role = within(canvasElement).getByTestId('surface-role');
    const paint = readPresetStyles(() => getComputedStyle(target).backgroundColor === getComputedStyle(role).backgroundColor);
    expect.soft(paint.defaultLookLight).toBe(true);
    expect(paint.defaultLookDark).toBe(true);
  },
};
