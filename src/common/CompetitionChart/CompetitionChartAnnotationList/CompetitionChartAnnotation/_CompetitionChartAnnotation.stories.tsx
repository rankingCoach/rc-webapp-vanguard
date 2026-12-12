import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { CompetitionChartAnnotation } from './CompetitionChartAnnotation';

const meta = {
  title: 'Vanguard/CompetitionChart/Annotation',
  component: CompetitionChartAnnotation,
  args: {
    svg: 'position_high',
    color: 'var(--s400, currentColor)',
    companyName: 'Company Name SRL',
    scoreRating: 4.5,
    lineHeight: 170,
  },
} satisfies Meta<typeof CompetitionChartAnnotation>;

export default meta;

export const ScoreAndName: StoryObj<typeof meta> = {
  play: async ({ canvasElement }) => {
    const card = within(canvasElement).getByTestId('competition-chart-annotation-card');
    await expect(within(card).getByText('Company Name SRL')).toBeVisible();
    await expect(within(card).getByText('4.5')).toBeVisible();
  },
};
