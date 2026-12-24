import type { Meta, StoryObj } from '@storybook/react-vite';
import { useLook } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { CompetitionChartAnnotationList } from './CompetitionChartAnnotationList';

/** The rotated chart of phones: the host draws the curve, the cards stand beside their lines. */
const meta = {
  title: 'Vanguard/CompetitionChart/AnnotationListPhone',
  component: CompetitionChartAnnotationList,
  args: {
    isMobile: true,
    annotationsPosition: [90, 230, 370],
    industryStandardScore: 2.7,
    businessScore: 4,
    bestInClassScore: 4.3,
    businessName: 'Company Name SRL',
  },
  render: (args) => (
    <div style={{ width: 340, height: 460, background: 'var(--fn-bg-surface, Canvas)' }}>
      <CompetitionChartAnnotationList {...args} />
    </div>
  ),
} satisfies Meta<typeof CompetitionChartAnnotationList>;

export default meta;

export const CardsBesideTheirLines: StoryObj<typeof meta> = {
  play: async ({ canvasElement }) => {
    const chart = within(canvasElement).getByTestId('CompetitionChartAnnotationList_Container');
    const cards = within(canvasElement).getAllByTestId('competition-chart-annotation-card');
    await expect(cards).toHaveLength(3);
    for (const card of cards) {
      const line = card.parentElement!.querySelector('[data-testid="competition-chart-annotation-line"]')!;
      await expect(line.getBoundingClientRect().right).toBeLessThan(card.getBoundingClientRect().left);
      await expect(card.getBoundingClientRect().right).toBeLessThanOrEqual(chart.getBoundingClientRect().right);
    }
  },
};

/** A long business name ends in "…" at the chart's edge. */
export const LongName: StoryObj<typeof meta> = {
  ...CardsBesideTheirLines,
  args: { businessName: 'Zahnarztpraxis Dr. Lena Hoffmann-Oberschmidt' },
  beforeEach: useLook(''),
};
