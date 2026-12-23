import '@testing-library/jest-dom/vitest';
import { render } from '@test-utils/test-utils';
import { screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { CompetitionChart } from './CompetitionChart';
import { getScoreRank } from './competition-chart-geometry';

vi.mock('react-apexcharts', () => ({ default: () => <div data-testid="apex-chart" /> }));

const props = {
  competitors: [],
  bestInClassScore: 5,
  industryStandardScore: 3,
  businessScore: 3.5,
  businessName: 'Company Name SRL',
};

describe('CompetitionChart', () => {
  test('renders the chart, scale and annotation region', () => {
    render(<CompetitionChart {...props} />);

    expect(screen.getByTestId('CompetitionChart_Container')).toBeInTheDocument();
    expect(screen.getByTestId('CompetitionChartScale_Container')).toBeInTheDocument();
    expect(screen.getByTestId('CompetitionChartAnnotationList_Container')).toBeInTheDocument();
  });

  test('passes the competitors and chart coordinates to the host bubble renderer', () => {
    const competitor = { score: 4, name: 'Competitor', reviewAmount: 15 };
    const renderBubbles = vi.fn(
      ({
        competitors,
        curvePeak,
        virtualize,
      }: {
        competitors: readonly { name: string }[];
        curvePeak: number;
        virtualize: (score: number) => number;
      }) => (
        <div>
          {competitors[0]?.name} at peak {curvePeak}, position {virtualize(5)}
        </div>
      ),
    );

    render(<CompetitionChart {...props} competitors={[competitor]} renderBubbles={renderBubbles} />);
    expect(screen.getByText('Competitor at peak 3, position 7')).toBeInTheDocument();
    expect(renderBubbles.mock.calls[0]?.[0].competitors[0]).toBe(competitor);
  });
});

test('ranks a score among the three markers; equal scores share the higher place', () => {
  expect([2.7, 4, 4.3].map((score) => getScoreRank(score, [2.7, 4, 4.3]))).toEqual(['low', 'mid', 'high']);
  expect(getScoreRank(4.5, [4.5, 4.5, 3])).toBe('high');
  expect(getScoreRank(3, [4.5, 4.5, 3])).toBe('low');
});
