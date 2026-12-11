import { render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { PublishingBoardStatusDonut } from './PublishingBoardStatusDonut';

vi.mock('react-apexcharts', () => ({ default: () => null }));

test('shows the connected card legend with counts and zero defaults', () => {
  render(<PublishingBoardStatusDonut isConnected isInCard statistics={{ published: 4, publishing: 2 }} />);

  const [chartLegend, cardLegend] = screen.getAllByTestId('PublishingBoard_DonutChart_Badges');
  expect(chartLegend).toBeEmptyDOMElement();
  const legend = within(cardLegend);
  expect(legend.getByText('Published')).toBeVisible();
  expect(legend.getByText('Publishing')).toBeVisible();
  expect(legend.getByText('4')).toBeVisible();
  expect(legend.getByText('2')).toBeVisible();
  expect(legend.getAllByText('0')).toHaveLength(2);
});

test('shows the listing discovery statuses outside a card', () => {
  render(<PublishingBoardStatusDonut isConnected={false} statistics={{ listed: 4, notListed: 2, incomplete: 1 }} />);

  const donut = within(screen.getByTestId('PublishingBoard_StatusDonutNotConnected'));
  expect(donut.getByText('Found')).toBeVisible();
  expect(donut.getByText('Not found')).toBeVisible();
  expect(donut.getByText('Incomplete')).toBeVisible();
});
