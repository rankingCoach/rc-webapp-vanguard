import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { userEvent as browserUserEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { IconNames } from '@vanguard/Icon/IconNames';
import { VanguardEnvironmentProvider } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import React from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { ClosedRecommendationCard } from './ClosedRecommendationCard';
import { OpenRecommendationCard } from './OpenRecommendationCard';
import { RecommendationCard, RecommendationCardProps } from './RecommendationCard';

/** The CTA shows only with the manageReputation right: the stories' environment grants it unless a story says otherwise. */
const WITH_MANAGE_REPUTATION = { manageReputation: true };

/** A local illustration (an inline SVG), so the stories need no network. The colours are the image's own pixels. */
const ILLUSTRATION = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150" viewBox="0 0 150 150"><circle cx="75" cy="75" r="70" fill="#e0e7ff"/><path d="M75 30l12 28 30 3-23 20 7 30-26-16-26 16 7-30-23-20 30-3z" fill="#4f46e5"/></svg>',
)}`;

/** The plain close (X): an icon in a clickable box, without a role or label of its own. */
const getCloseButton = (canvasElement: HTMLElement) =>
  canvasElement.querySelector<HTMLElement>('[class*="closeButton"]') as HTMLElement;

// Main RecommendationCard stories
export default {
  ...SbDecorator({
    title: 'BuildingBlocks/RecommendationCard',
    component: RecommendationCard,
    extra: {
      ...disableControls(['']),
    },
  }),
  decorators: [
    (Story: React.ComponentType, context: { parameters: { rights?: Record<string, boolean> } }) => (
      <VanguardEnvironmentProvider value={{ rights: context.parameters.rights ?? WITH_MANAGE_REPUTATION }}>
        <Story />
      </VanguardEnvironmentProvider>
    ),
  ],
};

type Story = StoryObj<typeof RecommendationCard>;
type OpenStory = StoryObj<typeof OpenRecommendationCard>;
type ClosedStory = StoryObj<typeof ClosedRecommendationCard>;

/**
 * **Basic Recommendation Card**
 */
export const BasicRecommendationCard: Story = {
  args: {
    title: 'Reply to your new reviews',
    description: 'Businesses that answer reviews within a day are trusted more by new customers.',
    ctaText: 'Turn on auto-replies',
    ctaIcon: IconNames.arrowRight,
    ctaOnClick: fn(),
    svgIcon: ILLUSTRATION,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Reply to your new reviews')).toBeInTheDocument();
    await expect(
      canvas.getByText('Businesses that answer reviews within a day are trusted more by new customers.'),
    ).toBeInTheDocument();
  },
};

/**
 * **Recommendation Card with Details**
 */
export const RecommendationCardWithDetails: Story = {
  args: {
    title: 'Collect more reviews',
    description: 'Ask happy customers for a review right after a purchase.',
    details: <div>Send a review invitation by email or text message within 24 hours of the visit.</div>,
    ctaText: 'Send invitations',
    ctaIcon: IconNames.check,
    ctaOnClick: fn(),
    svgIcon: ILLUSTRATION,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Collect more reviews')).toBeInTheDocument();

    // Test the "Learn more" functionality
    const learnMoreButton = canvas.getByText('Learn more');
    await userEvent.click(learnMoreButton);

    await expect(
      canvas.getByText('Send a review invitation by email or text message within 24 hours of the visit.'),
    ).toBeInTheDocument();
  },
};

/**
 * **Recommendation Card without Border**
 */
export const RecommendationCardNoBorder: Story = {
  args: {
    title: 'Connect Google Business Profile',
    description: 'Show your opening hours and photos on Google Search and Maps.',
    noBorder: true,
    ctaText: 'Connect',
    ctaOnClick: fn(),
    svgIcon: ILLUSTRATION,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Connect Google Business Profile')).toBeInTheDocument();
  },
};

/**
 * **Recommendation Card with Close Button**
 *
 * This story demonstrates the close button functionality.
 * When clicked, the card transitions to a closed state with:
 * 1. Only the icon (no "Recommended" text)
 * 2. The title and the CTA remain, plus a "Learn more" link
 * 3. The illustration disappears
 * 4. The "Learn more" button at the bottom disappears
 */
export const RecommendationCardWithCloseButton: Story = {
  args: {
    title: 'Add your logo',
    description: 'Your logo appears in posts, reviews and on your public profile.',
    ctaText: 'Upload logo',
    ctaIcon: IconNames.check,
    ctaOnClick: fn(),
    svgIcon: ILLUSTRATION,
    details: <div>Use a square image of at least 400 by 400 pixels.</div>,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    // Verify initial state
    await expect(canvas.getByText('Add your logo')).toBeInTheDocument();
    await expect(canvas.getByText('Recommended')).toBeInTheDocument();

    // Click the close button
    const closeButton = getCloseButton(canvasElement);
    await userEvent.click(closeButton);

    // Verify closed state
    await expect(canvas.getByText('Add your logo')).toBeInTheDocument();
    await expect(canvas.getByText('Learn more')).toBeInTheDocument();

    // Verify the "Recommended" text is no longer visible
    await expect(canvas.queryByText('Recommended')).not.toBeInTheDocument();

    // The closed card keeps the CTA (for an account with the manageReputation right)
    await expect(canvas.getByText('Upload logo')).toBeInTheDocument();
  },
};

// Open state component stories
export const OpenRecommendationCardStory: OpenStory = {
  render: (args) => <OpenRecommendationCard {...args} />,
  args: {
    title: 'Answer every review',
    description: 'Keep your response rate high to build trust.',
    ctaText: 'Write replies',
    ctaIcon: IconNames.check,
    ctaOnClick: fn(),
    svgIcon: ILLUSTRATION,
    onClose: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Answer every review')).toBeInTheDocument();
    await expect(canvas.getByText('Recommended')).toBeInTheDocument();
    await expect(canvas.getByText('Write replies')).toBeInTheDocument();
  },
};

// Closed state component stories
export const ClosedRecommendationCardStory: ClosedStory = {
  render: (args) => <ClosedRecommendationCard {...args} />,
  args: {
    title: 'Answer every review',
    ctaText: 'Send invitations',
    ctaIcon: IconNames.check,
    ctaOnClick: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Answer every review')).toBeInTheDocument();
    await expect(canvas.getByText('Learn more')).toBeInTheDocument();
    await expect(canvas.queryByText('Recommended')).not.toBeInTheDocument();
  },
};

// Closed state with details component stories
export const ClosedRecommendationCardWithDetailsStory: ClosedStory = {
  render: (args) => <ClosedRecommendationCard {...args} />,
  args: {
    title: 'Collect more reviews',
    ctaText: 'Send invitations',
    ctaIcon: IconNames.check,
    ctaOnClick: fn(),
    details: <div>Send a review invitation by email or text message within 24 hours of the visit.</div>,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Collect more reviews')).toBeInTheDocument();

    // Test the "Learn more" functionality
    const learnMoreButton = canvas.getByText('Learn more');
    await userEvent.click(learnMoreButton);

    // Verify details are shown
    await expect(
      canvas.getByText('Send a review invitation by email or text message within 24 hours of the visit.'),
    ).toBeInTheDocument();

    // Test the "Close" functionality
    const closeButton = canvas.getByText('Close');
    await userEvent.click(closeButton);

    // Verify we're back to the closed state
    await expect(canvas.getByText('Collect more reviews')).toBeInTheDocument();
  },
};

/** Without the manageReputation right the card shows no call to action. */
export const NoManageReputationRight: Story = {
  parameters: { rights: {} },
  args: {
    title: 'Reply to your new reviews',
    description: 'Businesses that answer reviews within a day are trusted more by new customers.',
    ctaText: 'Turn on auto-replies',
    ctaIcon: IconNames.arrowRight,
    ctaOnClick: fn(),
    svgIcon: ILLUSTRATION,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByText('Reply to your new reviews')).toBeVisible(), { timeout: 5000 });
    await expect(canvas.queryByText('Turn on auto-replies')).toBeNull();
  },
};

export const HostlessCardPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="recommendation-paint">
      <style>{'[data-testid="recommendation-paint"] * { transition: none !important }'}</style>
      <RecommendationCard title="Reply to reviews" description="Build trust." details="A suggested next step." />
      <RecommendationCard title="Borderless" description="A plain card." noBorder />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const wrapper = within(canvasElement).getByTestId('recommendation-paint');
    const canvas = within(wrapper);
    const [card, borderless] = wrapper.querySelectorAll('[data-slot="recommendation-card"]');
    const close = getCloseButton(card as HTMLElement);
    const learn = wrapper.querySelector('[data-slot="recommendation-card-toggle"]')!;
    const read = () => ({
      surface: getComputedStyle(card).backgroundColor,
      border: getComputedStyle(card).borderTopColor,
      shadow: getComputedStyle(card).boxShadow,
      borderless: getComputedStyle(borderless).borderTopStyle,
      description: getComputedStyle(canvas.getByText('Build trust.')).color,
      close: getComputedStyle(close).backgroundColor,
      toggle: getComputedStyle(learn).backgroundColor,
      toggleInk: getComputedStyle(canvas.getByText('Learn more')).color,
    });
    const paint = readPresetStyles(read);
    expect(paint.defaultLookLight).toMatchObject({
      surface: 'oklch(1 0 0)', border: 'oklch(0.922 0 0)', borderless: 'none', description: 'oklch(0.556 0 0)',
      close: 'oklch(0.97 0 0)', toggle: 'oklch(0.145 0 0)', toggleInk: 'oklch(1 0 0)',
    });
    expect(paint.defaultLookDark).toMatchObject({
      surface: 'oklch(0.205 0 0)', border: 'oklch(1 0 0 / 0.1)', borderless: 'none', description: 'oklch(0.708 0 0)',
      close: 'oklch(0.269 0 0)', toggle: 'oklch(0.985 0 0)', toggleInk: 'oklch(0.145 0 0)',
    });
    expect(paint.defaultLookLight.shadow).not.toBe('none');
    await browserUserEvent.hover(close);
    expect(readPresetStyles(() => getComputedStyle(close).backgroundColor).defaultLookLight).not.toBe('rgba(0, 0, 0, 0)');
    await browserUserEvent.unhover(close);

    for (const [name, value] of Object.entries({
      '--fn-bg': '#123456', '--a1-100': '#234567', '--a1100': '#345678', '--fn-fg-light': '#345678',
      '--fn-bg-var': '#456789', '--fn-fg': '#56789a', '--text-color': '#90abc0',
    })) wrapper.style.setProperty(name, value);
    const hosted = readPresetStyles(read);
    expect(hosted.designLanguageLight.description).toBe('rgb(144, 171, 192)');
    expect(hosted.designLanguageDark.description).toBe('rgb(144, 171, 192)');
    expect(hosted.defaultLookLight).toEqual({ ...hosted.designLanguageLight, description: 'rgb(52, 86, 120)' });
    expect(hosted.defaultLookDark).toEqual({ ...hosted.designLanguageDark, description: 'rgb(52, 86, 120)' });
  },
};
