import { BarChartSeries } from '../../BarChart';

export const stackedSeries = [
  { name: 'Likes', data: [12, 8, 15, 6, 10] },
  { name: 'Shares', data: [5, 9, 3, 7, 4] },
  { name: 'Comments', data: [2, 4, 6, 1, 3] },
];

export const lastSeriesZeroSeries = [
  { name: 'Likes', data: [12, 8, 15] },
  { name: 'Shares', data: [5, 9, 3] },
  { name: 'Comments', data: [0, 0, 0] },
];

const reactionsWeek: BarChartSeries[] = [
  { name: 'Like', data: [24, 31, 18, 27, 35, 22, 29] },
  { name: 'Love', data: [8, 12, 6, 9, 14, 7, 10] },
  { name: 'Wow', data: [3, 5, 2, 4, 6, 1, 3] },
  { name: 'Haha', data: [2, 4, 1, 3, 5, 2, 0] },
  { name: 'Sorry', data: [1, 0, 2, 1, 0, 1, 2] },
  { name: 'Anger', data: [0, 1, 0, 2, 1, 0, 1] },
];

export const buildReactionSeries = (days: number): BarChartSeries[] =>
  reactionsWeek.map(({ name, data }) => ({
    name,
    data: Array.from({ length: days }, (_, day) => data[day % data.length]),
  }));

export const buildJulyLabels = (days: number): string[] => Array.from({ length: days }, (_, day) => `${day + 1} Jul`);

export const sparseReactionSeries: BarChartSeries[] = [
  { name: 'Like', data: [11, 3, 4] },
  { name: 'Love', data: [2, 0, 2] },
  { name: 'Wow', data: [0, 0, 0] },
  { name: 'Haha', data: [0, 0, 0] },
  { name: 'Sorry', data: [0, 0, 0] },
  { name: 'Anger', data: [0, 0, 0] },
];

export const sparseReactionTopSegments = [
  { series: 1, category: 0 },
  { series: 0, category: 1 },
  { series: 1, category: 2 },
];

export const allZeroReactionSeries: BarChartSeries[] = sparseReactionSeries.map(({ name }) => ({
  name,
  data: [0, 0, 0],
}));
