import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import React from 'react';
import { expect, within } from 'storybook/test';
import { PageSectionRecommended, type RecommendationCardProps } from './PageSectionRecommended';

type Story = StoryObj<typeof PageSectionRecommended>;

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/PageSectionRecommended',
    component: PageSectionRecommended,

    extra: {
      argTypes: {
        hasBadge: {
          defaultValue: true,
        },
        buttonText: {
          defaultValue: 'Find out how you can get listed',
        },
        title: {
          defaultValue: [
            "You're not listed in 19 directories.",
            'Publish your business now in all directories with one click.',
          ],
        },
        description: {
          defaultValue:
            'Upgrade to rankingCoach 360, and with just a few clicks, you can now automatically add your business to up to 25 top directories or take over existing entries.',
        },
      },
    },
  }),
};

export const RecommendationCardStory = (props: RecommendationCardProps) => {
  return (
    <div style={{ padding: 100 }}>
      <PageSectionRecommended {...props} />
    </div>
  );
};

// The board widths of the accent pass (GST-33): SWP-35 at 1440 px, the phone at 390 px.
const boardViewports = {
  viewport: {
    options: {
      boardDesktop: { name: 'Board desktop 1440', styles: { width: '1440px', height: '1000px' }, type: 'desktop' },
      boardPhone: { name: 'Board phone 390', styles: { width: '390px', height: '844px' }, type: 'mobile' },
    },
  },
};

const renderCard = (args: RecommendationCardProps) => (
  <div style={{ padding: 16, maxWidth: 1200 }}>
    <PageSectionRecommended {...args} />
  </div>
);

/** A recommendation (SWP-35, GST-33): the pill "Recommended" above the title, on a white card (1440 px). */
export const Recommended: Story = {
  parameters: boardViewports,
  globals: { viewport: { value: 'boardDesktop', isRotated: false } },
  args: {
    title: 'Adjust your business profile down to the last detail!',
    description: ['In Profile fine tuning you will be able to add your business attributes and services.'],
    buttonText: 'Connect Google Business Profile',
  },
  render: renderCard,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('PageSectionRecommended_Badge')).toHaveTextContent('Recommended');
    const card = canvas.getByTestId('PageSectionRecommended');
    await expect(getComputedStyle(card).borderRadius).toBe('24px');
    await expect(getComputedStyle(card).boxShadow).not.toBe('none');
    await expectClassicPaint(card, 'recommendation');
  },
};

/** The same recommendation on a phone (390 px). */
export const RecommendedOnAPhone: Story = {
  ...Recommended,
  globals: { viewport: { value: 'boardPhone', isRotated: false } },
  play: async (context) => {
    await Recommended.play!(context);
    const card = within(context.canvasElement).getByTestId('PageSectionRecommended');
    // a long label wraps: it is neither cut nor pushes the content into the card's padding
    const frame = card.getBoundingClientRect();
    const button = within(card).getByRole('button').getBoundingClientRect();
    await expect(button.left - frame.left).toBeGreaterThanOrEqual(15.5);
    await expect(frame.right - button.right).toBeGreaterThanOrEqual(15.5);
    const label = within(card).getByText('Connect Google Business Profile');
    await expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth + 1);
  },
};

/** A page that needs a connection (SWP-08 "Not connected"): the amber tag, never the accent. */
export const NeedsAttention: Story = {
  ...Recommended,
  args: {
    ...Recommended.args,
    badgeText: 'Needs your attention',
    badgeTone: 'attention',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('Needs your attention')).toBeVisible();
    await expect(canvas.queryByText('Recommended')).toBeNull();
    await expectClassicPaint(canvas.getByTestId('PageSectionRecommended'), 'attention');
  },
};

/** The picture keeps its gap (4 spacing steps, so it grows with the root font) when the host resets margins. */
export const PictureWithHostReset: Story = {
  parameters: boardViewports,
  globals: { viewport: { value: 'boardDesktop', isRotated: false } },
  render: () => (
    <section data-testid="recommendation-with-host-reset">
      <style>{':where([data-testid="recommendation-with-host-reset"]) div { margin: 0; }'}</style>
      <PageSectionRecommended title="Recommended" imageUrl="data:image/svg+xml,%3Csvg/%3E" />
    </section>
  ),
  play: async ({ canvasElement }) => {
    const root = canvasElement.ownerDocument.documentElement;
    const previous = root.style.fontSize;
    const picture = canvasElement.querySelector('[data-slot="page-section-recommended-image"]')!;
    await expect(picture).toBeVisible();
    await expect(getComputedStyle(picture).marginRight).toBe('32px');
    root.style.fontSize = '20px';
    try {
      await expect(getComputedStyle(picture).marginRight).toBe('40px');
    } finally {
      root.style.fontSize = previous;
    }
  },
};
