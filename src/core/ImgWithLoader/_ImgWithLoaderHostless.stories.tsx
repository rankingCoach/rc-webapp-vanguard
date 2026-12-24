import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';

import { ImgWithLoader } from './ImgWithLoader';

export default { title: 'Vanguard/ImgWithLoader/Hostless' };

export const MediaBadgePaint: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <ImgWithLoader
        src="data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='150'%20height='150'%3E%3Crect%20width='150'%20height='150'%20fill='navy'/%3E%3C/svg%3E"
        alt="Storefront"
        width={150}
        height={150}
        showMediaType
        mediaType="video"
        additionalText="0:46"
      />
      <span data-testid="inverse-ink" style={{ color: 'light-dark(var(--vgk-role-background), var(--vgk-role-fg))' }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const img = await canvas.findByAltText('Storefront');
    await waitFor(() => expect(img).toBeVisible());
    const badge = canvasElement.querySelector('[data-slot="img-with-loader-media-type"]')!;
    const label = canvas.getByText('0:46');
    const roles = canvas.getByTestId('inverse-ink');
    const paint = readPresetStyles(() => ({
      gradient: getComputedStyle(badge).backgroundImage.startsWith('linear-gradient('),
      label: getComputedStyle(label).color === getComputedStyle(roles).color,
    }));
    const wanted = { gradient: true, label: true };
    expect.soft(paint.defaultLookLight).toEqual(wanted);
    expect(paint.defaultLookDark).toEqual(wanted);
  },
};
