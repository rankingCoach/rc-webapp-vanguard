import { InfoIcon } from '@common/InfoIcon/InfoIcon';
import { ListingServiceTitle } from '@common/ListingServiceTitle/ListingServiceTitle';
import listingStyles from '@common/ListingServiceTitle/ListingServiceTitle.module.scss';
import { ToggleChip } from '@common/ToggleChip/ToggleChip';
import type { StoryObj } from '@storybook/react-vite';
import { ActionBarMessage } from '@vanguard/ActionBar/ActionBarTemplates/ActionBarMessage/ActionBarMessage';
import { expect, waitFor, within } from 'storybook/test';
import { PageSectionRecommended } from './PageSectionRecommended';
import styles from './PageSectionRecommended.module.scss';

export default { title: 'Vanguard/PageSectionRecommended/Common surface fallbacks' };

const colours = (scheme: 'light' | 'dark', surface: string, ink: string, muted: string): StoryObj => ({
  globals: { theme: scheme },
  beforeEach: () => {
    const { body } = document;
    const previous = body.getAttribute('data-design-language');
    body.setAttribute('data-design-language', '');
    return () => {
      if (previous === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previous);
    };
  },
  render: () => (
    <div className="react-container" data-testid="common-surface-fallbacks">
      <InfoIcon testId="service-help" message="Account information" />
      <ListingServiceTitle
        avatarIcon="gmb"
        smallAvatarIcon="facebook"
        title="Business Profile"
        connectedAs="Cafe manager"
        insideSurfaceCard
      />
      <PageSectionRecommended title="Recommended next step" />
      <ToggleChip pressed={false} onToggle={() => undefined}>Show nearby services</ToggleChip>
      <ActionBarMessage type="info" title="Update scheduled" description="Your profile will refresh." />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', scheme));
    const root = canvas.getByTestId('common-surface-fallbacks');
    const listing = canvas.getByTestId('ListingService_Title');
    const avatar = listing.querySelector(`.${listingStyles.smallAvatar}`)!;
    const check = (fill: string, foreground: string, secondary: string) => expect({
      glyph: getComputedStyle(canvas.getByTestId('service-help').querySelector('svg path')!).fill,
      avatarHalo: getComputedStyle(avatar).boxShadow,
      accountName: getComputedStyle(listing.querySelector('em')!).color,
      recommendation: getComputedStyle(root.querySelector(`.${styles.cardSurface}`)!).backgroundColor,
      chip: getComputedStyle(canvas.getByRole('button', { name: 'Show nearby services' })).color,
      actionTitle: getComputedStyle(canvas.getByText('Update scheduled')).color,
      actionDescription: getComputedStyle(canvas.getByText('Your profile will refresh.')).color,
    }).toEqual({
      glyph: secondary,
      avatarHalo: `${fill} 0px 0px 0px 2px`,
      accountName: foreground,
      recommendation: fill,
      chip: secondary,
      actionTitle: foreground,
      actionDescription: secondary,
    });
    const theme = {
      '--fn-bg-surface': '#123456',
      '--fn-fg': '#234567',
      '--fn-fg-light': '#345678',
    };

    try {
      Object.keys(theme).forEach((name) => root.style.setProperty(name, 'initial'));
      await waitFor(() => check(surface, ink, muted));
      Object.entries(theme).forEach(([name, value]) => root.style.setProperty(name, value));
      await waitFor(() => check('rgb(18, 52, 86)', 'rgb(35, 69, 103)', 'rgb(52, 86, 120)'));
    } finally {
      Object.keys(theme).forEach((name) => root.style.removeProperty(name));
    }
  },
});

export const Light = colours('light', 'rgb(255, 255, 255)', 'rgb(38, 51, 73)', 'rgb(80, 101, 134)');
export const Dark = colours('dark', 'rgb(24, 33, 47)', 'rgb(246, 249, 252)', 'rgb(185, 197, 216)');
