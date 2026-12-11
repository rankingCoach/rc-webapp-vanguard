import type { Meta, StoryObj } from '@storybook/react-vite';
import React, { useLayoutEffect } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';
import { AvatarIconMap } from '@vanguard/Avatar/Avatar.enum';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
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

type StoryArgs = Pick<ListingServiceConnectionDetailsProps, 'simplifiedView' | 'insideSurfaceCard'> &
  Partial<Pick<ListingServiceTitleConfigType, 'isConnected' | 'disconnectLoading'>> & {
    ownershipPendingRequests?: number;
    type: Service;
    designLanguage?: boolean;
  };

const ListingServiceConnectionDetailsState = (args: StoryArgs) => {
  const { isConnected = false, disconnectLoading, ownershipPendingRequests, type, designLanguage, ...props } = args;
  const service = SERVICES[type];

  useLayoutEffect(() => {
    const attribute = 'data-design-language';
    const previous = document.body.getAttribute(attribute);
    document.body.toggleAttribute(attribute, !!designLanguage);
    return () => {
      if (previous === null) document.body.removeAttribute(attribute);
      else document.body.setAttribute(attribute, previous);
    };
  }, [designLanguage]);
  const listingServiceTitleConfig: ListingServiceTitleConfigType = {
    avatarIcon: service.avatarIcon,
    title: service.title,
    listingUrl: service.listingUrl,
    viewListingUrlText: service.viewListingUrlText,
    isConnected,
    hasListingService: true,
    disconnectLoading,
    getDisconnectAction: () => (isConnected ? fn() : undefined),
    getConnectedAs: () => (isConnected ? service.connectedAs : undefined),
    getOwnershipCallback: ownershipPendingRequests === undefined ? undefined : fn(),
    getOwnershipPendingRequests: () => ownershipPendingRequests,
  };
  const details = (
    <ListingServiceConnectionDetails
      {...props}
      listingServiceTitleConfig={listingServiceTitleConfig}
      onConnectClick={fn()}
    />
  );
  // the cards layout of Social › Connections: the platform in its own SurfaceCard
  return props.insideSurfaceCard ? <SurfaceCard padded>{details}</SurfaceCard> : details;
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

/**
 * Inside a SurfaceCard with the design language on (SWP-05): the card row of Social › Connections.
 */
export const InCardConnectedDesignLanguage: Story = {
  args: { type: 'X', isConnected: true, insideSurfaceCard: true, designLanguage: true },
  play: ({ canvasElement }) => expectText(canvasElement, 'Connected'),
};

export const InCardNotConnectedDesignLanguage: Story = {
  args: { type: 'linkedIn', insideSurfaceCard: true, designLanguage: true },
  play: ({ canvasElement }) => expectText(canvasElement, 'Connect'),
};

export const InCardOwnershipRequestPendingDesignLanguage: Story = {
  args: {
    type: 'google',
    isConnected: true,
    ownershipPendingRequests: 2,
    insideSurfaceCard: true,
    designLanguage: true,
  },
  play: ({ canvasElement }) => expectText(canvasElement, 'Get ownership of your listing'),
};
