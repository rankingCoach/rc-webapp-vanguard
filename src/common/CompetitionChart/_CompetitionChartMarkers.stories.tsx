import type { ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import { CompetitionChart, type CompetitionChartBubbleContext, type CompetitionChartCompetitorType } from './index';

/**
 * Marker card placement (AW-341): the industry standard / own business / best in class cards stay inside the chart
 * at their original height — moved sideways and apart as far as their lines allow; a slight overlap is accepted.
 */
const meta = {
  title: 'Vanguard/CompetitionChart/Markers',
  component: CompetitionChart,
  decorators: [
    (Story, { parameters }) => (
      <VanguardThemeProvider config={{ preset: parameters.defaultLook ? 'default' : 'classic', ownSwitch: true }}>
        <Story />
      </VanguardThemeProvider>
    ),
  ],
} satisfies Meta<typeof CompetitionChart>;

export default meta;

type Story = StoryObj<typeof CompetitionChart>;

const competitors: CompetitionChartCompetitorType[] = [3.4, 3.9, 4.1, 4.3, 4.5, 4.6, 4.7, 4.8, 4.8, 4.9, 5, 5].map(
  (score, index) => ({ score, name: `Competitor #${index + 1}`, position: index + 1, reviewAmount: 10 + index * 7 }),
);

/** The widget wraps the chart in a clipping box (`overflow: hidden`), so a card past the edge is cut off there. */
const ClippingChatWidth = ({ width, children }: { width: number; children: ReactNode }) => (
  <div style={{ width, maxWidth: '100%', overflow: 'hidden', background: 'var(--fn-bg-surface, Canvas)' }}>
    {children}
  </div>
);

const expectMarkerCardsInsideChart = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  const container = await canvas.findByTestId('CompetitionChartAnnotationList_Container', undefined, { timeout: 8000 });
  await waitFor(
    () => {
      const containerBox = container.getBoundingClientRect();
      const cards = Array.from(
        container.querySelectorAll<HTMLElement>('[data-testid="competition-chart-annotation-card"]'),
      );
      expect(cards.length).toBeGreaterThan(0);
      const cardBoxes = cards.map((card) => card.getBoundingClientRect());
      cardBoxes.forEach((cardBox) => {
        expect(cardBox.left).toBeGreaterThanOrEqual(containerBox.left - 1);
        expect(cardBox.right).toBeLessThanOrEqual(containerBox.right + 1);
      });
    },
    { timeout: 8000 },
  );
};

export const IndustryAndBestInClassAtTheFiveStarEdge: Story = {
  args: {
    competitors,
    industryStandardScore: 4.8,
    bestInClassScore: 5,
    businessScore: 0,
    businessName: 'Michael Ivory Photography',
    businessLogo: '',
  },
  render: (args) => (
    <ClippingChatWidth width={820}>
      <CompetitionChart {...args} />
    </ClippingChatWidth>
  ),
  play: async ({ canvasElement }) => expectMarkerCardsInsideChart(canvasElement),
};

export const ThreeCloseMarkersInANarrowChat: Story = {
  args: {
    competitors,
    industryStandardScore: 4.4,
    bestInClassScore: 4.7,
    businessScore: 4.6,
    businessName: 'Zahnarztpraxis Dr. Lena Hoffmann',
    businessLogo: '',
  },
  render: (args) => (
    <ClippingChatWidth width={520}>
      <CompetitionChart {...args} />
    </ClippingChatWidth>
  ),
  play: async ({ canvasElement }) => expectMarkerCardsInsideChart(canvasElement),
};

/** The own business (selected by default, so raised above the others) between two close cards. */
export const SelectedOwnCardBetweenCloseCards: Story = {
  args: {
    competitors,
    industryStandardScore: 4.9,
    bestInClassScore: 5,
    businessScore: 4.8,
    businessName: 'Michael Ivory Photography',
    businessLogo: '',
  },
  render: (args) => (
    <ClippingChatWidth width={520}>
      <CompetitionChart {...args} />
    </ClippingChatWidth>
  ),
  play: async ({ canvasElement }) => expectMarkerCardsInsideChart(canvasElement),
};

export const OwnScoreFarFromTheOthers: Story = {
  args: {
    competitors,
    industryStandardScore: 4.6,
    bestInClassScore: 4.9,
    businessScore: 3.2,
    businessName: 'Bäckerei Schmidt',
    businessLogo: '',
  },
  render: (args) => (
    <ClippingChatWidth width={820}>
      <CompetitionChart {...args} />
    </ClippingChatWidth>
  ),
  play: async ({ canvasElement }) => expectMarkerCardsInsideChart(canvasElement),
};

export const ShadcnDarkNarrow: Story = {
  ...ThreeCloseMarkersInANarrowChat,
  parameters: { defaultLook: true },
  beforeEach: withoutStorybookTheme,
  globals: { theme: 'dark' },
};

export const WideChart: Story = {
  ...OwnScoreFarFromTheOthers,
  args: {
    competitors,
    businessName: 'Company Name SRL',
    businessLogo: '',
    businessScore: 4,
    bestInClassScore: 4.3,
    industryStandardScore: 2.7,
  },
  render: (args) => (
    <ClippingChatWidth width={1000}>
      <CompetitionChart {...args} />
    </ClippingChatWidth>
  ),
};

const renderStubBubbles = ({ competitors, curvePeak, virtualize }: CompetitionChartBubbleContext) => (
  <svg width="100%" height={300} viewBox="0 0 100 30" aria-label="Competitor bubble overlay" role="img">
    {competitors.map((competitor) => (
      <circle
        key={competitor.name}
        cx={(100 * virtualize(competitor.score)) / virtualize(5)}
        cy={30 - curvePeak * 4}
        r={1}
      >
        <title>{competitor.name}</title>
      </circle>
    ))}
  </svg>
);

export const WithHostBubbleOverlay: Story = {
  ...ThreeCloseMarkersInANarrowChat,
  args: { ...ThreeCloseMarkersInANarrowChat.args, renderBubbles: renderStubBubbles },
  play: async ({ canvasElement }) => {
    await expectMarkerCardsInsideChart(canvasElement);
    const overlay = within(canvasElement).getByRole('img', { name: 'Competitor bubble overlay' });
    await expect(overlay.querySelectorAll('circle')).toHaveLength(competitors.length);
  },
};
