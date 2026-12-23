import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { AvatarIconMap } from '@vanguard/Avatar/Avatar.enum';
import { InfoBox } from '@vanguard/InfoBox/InfoBox';
import React from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';
import {
  ListingServiceConnectionDetails,
  type ListingServiceConnectionDetailsProps,
  type ListingServiceTitleConfigType,
} from './ListingServiceConnectionDetails';

type Service = 'google' | 'facebook' | 'X' | 'linkedIn';

const SERVICES: Record<
  Service,
  Pick<ListingServiceTitleConfigType, 'avatarIcon' | 'title' | 'listingUrl' | 'viewListingUrlText'> & {
    connectedAs: string;
  }
> = {
  google: {
    avatarIcon: AvatarIconMap.gmb,
    title: 'Google Business Profile',
    listingUrl: 'https://www.google.com/maps/place/Gosh+Comics',
    viewListingUrlText: 'View Google Business Profile',
    connectedAs: 'goshcomics@gmail.com',
  },
  facebook: {
    avatarIcon: AvatarIconMap.facebook,
    title: 'Facebook and Instagram',
    listingUrl: 'https://www.facebook.com/goshcomics',
    viewListingUrlText: 'View Facebook',
    connectedAs: 'Gosh Comics',
  },
  X: {
    avatarIcon: AvatarIconMap.x,
    title: 'X',
    listingUrl: 'https://x.com/goshcomics',
    viewListingUrlText: 'View X',
    connectedAs: '@goshcomics',
  },
  linkedIn: {
    avatarIcon: AvatarIconMap.linkedin,
    title: 'LinkedIn',
    listingUrl: 'https://www.linkedin.com/company/goshcomics',
    viewListingUrlText: 'View LinkedIn',
    connectedAs: 'Gosh Comics Ltd',
  },
};

type StoryArgs = Pick<
  ListingServiceConnectionDetailsProps,
  'simplifiedView' | 'insideSurfaceCard' | 'instagramPageUrl' | 'renderInstagramNotice'
> &
  Partial<ListingServiceTitleConfigType> & {
    ownershipPendingRequests?: number;
    type: Service;
    connectedAs?: string;
  };

const ListingServiceConnectionDetailsState = (args: StoryArgs) => {
  const { simplifiedView, insideSurfaceCard, instagramPageUrl, renderInstagramNotice, ...config } = args;
  const { isConnected = false, ownershipPendingRequests, type, ...service } = { ...SERVICES[args.type], ...config };
  const listingServiceTitleConfig: ListingServiceTitleConfigType = {
    hasListingService: true,
    isConnected,
    getDisconnectAction: () => (isConnected ? fn() : undefined),
    getConnectedAs: () => (isConnected ? service.connectedAs : undefined),
    getOwnershipCallback: ownershipPendingRequests === undefined ? undefined : fn(),
    getOwnershipPendingRequests: () => ownershipPendingRequests,
    ...service,
  };
  const details = (
    <ListingServiceConnectionDetails
      simplifiedView={simplifiedView}
      insideSurfaceCard={insideSurfaceCard}
      instagramPageUrl={instagramPageUrl}
      renderInstagramNotice={renderInstagramNotice}
      listingServiceTitleConfig={listingServiceTitleConfig}
      onConnectClick={fn()}
    />
  );
  // the cards layout of Social › Connections: the platform in its own SurfaceCard
  return insideSurfaceCard ? <SurfaceCard padded>{details}</SurfaceCard> : details;
};

export default {
  title: 'Components/ListingServiceConnectionDetails',
  component: ListingServiceConnectionDetailsState,
  argTypes: {
    type: { control: 'select', options: ['google', 'facebook', 'X', 'linkedIn'] },
  },
} satisfies Meta<StoryArgs>;

type Story = StoryObj<StoryArgs>;

const expectText = async (canvasElement: HTMLElement, text: string | RegExp) => {
  const canvas = within(canvasElement);
  await waitFor(() => expect(canvas.getByText(text)).toBeVisible(), { timeout: 5000 });
};

export const GoogleMyBusiness: Story = {
  args: { type: 'google' },
  play: ({ canvasElement }) => expectText(canvasElement, 'Google Business Profile'),
};

export const Facebook: Story = {
  args: { type: 'facebook' },
  play: ({ canvasElement }) => expectText(canvasElement, 'Facebook and Instagram'),
};

export const X: Story = {
  args: { type: 'X' },
  play: ({ canvasElement }) => expectText(canvasElement, 'X'),
};

export const LinkedIn: Story = {
  args: { type: 'linkedIn' },
  play: ({ canvasElement }) => expectText(canvasElement, 'LinkedIn'),
};

export const GoogleConnected: Story = {
  args: { type: 'google', isConnected: true },
  play: ({ canvasElement }) => expectText(canvasElement, 'Connected'),
};

export const FacebookConnected: Story = {
  args: { type: 'facebook', isConnected: true },
  play: ({ canvasElement }) => expectText(canvasElement, 'Connected'),
};

export const XConnected: Story = {
  args: { type: 'X', isConnected: true },
  play: ({ canvasElement }) => expectText(canvasElement, 'Connected'),
};

export const LinkedInConnected: Story = {
  args: { type: 'linkedIn', isConnected: true },
  play: ({ canvasElement }) => expectText(canvasElement, 'Connected'),
};

export const OwnershipRequestPending: Story = {
  args: { type: 'google', isConnected: true, ownershipPendingRequests: 1 },
  play: ({ canvasElement }) => expectText(canvasElement, 'Connected'),
};

export const DisconnectLoading: Story = {
  args: { type: 'facebook', isConnected: true, disconnectLoading: true },
  play: ({ canvasElement }) => expectText(canvasElement, 'Connected'),
};

export const SimplifiedViewDisconnected: Story = {
  args: { type: 'facebook', simplifiedView: true },
  play: ({ canvasElement }) => expectText(canvasElement, 'Facebook and Instagram'),
};

export const SimplifiedViewConnected: Story = {
  args: { type: 'google', simplifiedView: true, isConnected: true },
  play: ({ canvasElement }) => expectText(canvasElement, 'Google Business Profile'),
};

const instagramNotice = (className?: string) => (
  <div className={className}>
    <InfoBox
      type="info"
      title="Connect Instagram"
      description={'Link your Instagram account to this page. <a href="#instagram">Read more</a>'}
    />
  </div>
);

/** Inside a SurfaceCard (SWP-05, SWP-21): the card row of Social › Connections. */
export const InCardConnected: Story = {
  args: { type: 'X', isConnected: true, insideSurfaceCard: true },
  play: async ({ canvasElement }) => {
    await expectText(canvasElement, 'Connected');
    const link = within(canvasElement).getByRole('link', { name: 'View X' });
    await expect(getComputedStyle(link.querySelector('.rc-text')!)).toMatchObject({
      fontSize: '13px',
      fontWeight: '600',
    });
    await expectClassicPaint(canvasElement, 'connected');
  },
};

export const InCardConnectedDark: Story = { ...InCardConnected, globals: { theme: 'dark' } };

export const InCardNotConnected: Story = {
  args: { type: 'linkedIn', insideSurfaceCard: true },
  play: async ({ canvasElement }) => {
    await expectText(canvasElement, 'Connect');
    await expectClassicPaint(canvasElement, 'not connected');
  },
};

export const InCardOwnershipRequestPending: Story = {
  args: { type: 'google', isConnected: true, ownershipPendingRequests: 2, insideSurfaceCard: true },
  play: async ({ canvasElement }) => {
    await expectText(canvasElement, 'Get ownership of your listing');
    await expectClassicPaint(canvasElement, 'ownership pending');
  },
};

export const InCardWithInstagram: Story = {
  args: {
    type: 'facebook',
    isConnected: true,
    insideSurfaceCard: true,
    instagramPageUrl: 'https://www.instagram.com/goshcomics',
    renderInstagramNotice: instagramNotice,
    smallAvatarIcon: AvatarIconMap.instagram,
  },
  play: async ({ canvasElement }) => {
    await expectText(canvasElement, 'Connect Instagram');
    await expectClassicPaint(canvasElement, 'with the Instagram notice');
  },
};

export const InCardWithInstagramDark: Story = { ...InCardWithInstagram, globals: { theme: 'dark' } };

/** Long names and translations on a phone stay inside the card. */
export const InCardLongTextsOnPhone: Story = {
  args: {
    type: 'google',
    title: 'Google-Unternehmensprofilverwaltungsübersicht',
    connectedAs: 'buchhandlung.schwarzwaelderkirschtorte.verwaltung@unternehmensprofil-beispiel.de',
    viewListingUrlText: 'Google-Unternehmensprofil in neuem Tab ansehen',
    getDisconnectedText: () => 'Verbindung mit Google-Unternehmensprofil trennen',
    isConnected: true,
    insideSurfaceCard: true,
  },
  decorators: [
    (Story) => (
      <div style={{ width: 320 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    await expectText(canvasElement, 'Connected');
    const card = canvasElement.querySelector<HTMLElement>('[data-slot="surface-card"]')!;
    const edge = card.getBoundingClientRect().right;
    const pastTheEdge = [...card.querySelectorAll<HTMLElement>('.rc-text, [data-slot="button"]')].filter(
      (part) => part.getBoundingClientRect().right > edge,
    );
    await expect(pastTheEdge).toEqual([]);
  },
};
