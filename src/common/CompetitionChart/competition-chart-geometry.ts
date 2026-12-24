import type { Dispatch, SetStateAction } from 'react';

const formatScore = (score: number) => Math.round(score * 10) / 10;

export const getChartLineGradient = (
  industryStandardScore: number,
  bestInClassScore: number,
  businessScore: number,
  virtualSegmentWidth: number,
  isMobile?: boolean,
) => {
  /**
   * Colors
   */
  const middle = 'var(--w500, var(--vgk-role-warn-fg, light-dark(#db7d0a, #ef8700)))';
  let colors = ['var(--e500)', 'var(--e500)', middle, 'var(--s500)', 'var(--s500)'];
  if (isMobile) {
    // Mobile Chart is rotated, so we have to reverse the colors
    colors = colors.reverse();
  }

  /**
   * Points
   */
  // Converts a score (virtualX(1)...virtualX(5) - 1) to a percentage (0%...100%) using virtual segment Width
  const convertScoreToPoint = (value: number) => {
    return formatScore(value) * virtualSegmentWidth;
  };

  // Generate points, filter for unique and sort
  let points = [
    convertScoreToPoint(industryStandardScore),
    convertScoreToPoint(bestInClassScore),
    convertScoreToPoint(businessScore),
  ]
    .filter((v, i, a) => a.indexOf(v) === i)
    .sort((a, b) => a - b);

  if (isMobile) {
    // Mobile Chart is rotated, so we have to reverse the points
    points = points.map((item) => {
      return 100 - item;
    });
    points = points.reverse();
  }

  /**
   * Middle stops (related to annotations on the graph)
   */
  // Generate stops depending on points (offset represents a percentage)
  let middleStops: { offset: number; color: string }[] = [];
  if (points.length === 3) {
    middleStops = [
      {
        offset: points[0],
        color: colors[1],
      },
      {
        offset: points[1],
        color: colors[2],
      },
      {
        offset: points[2],
        color: colors[3],
      },
    ];
  }
  if (points.length === 2) {
    middleStops = [
      {
        offset: points[0],
        color: colors[2],
      },
      {
        offset: points[1],
        color: colors[3],
      },
    ];
  }
  if (points.length === 1) {
    middleStops = [
      {
        offset: points[0],
        color: colors[2],
      },
    ];
  }

  /**
   * All Stops
   */
  const colorStops = [
    {
      offset: 0,
      color: colors[0],
    },
    ...middleStops,
    {
      offset: 100,
      color: colors[4],
    },
  ];

  // Return gradient
  return {
    type: 'gradient',
    gradient: {
      type: 'horizontal',
      colorStops: colorStops,
    },
  };
};

/**
 * Axis Virtualization
 * ---
 * This function returns the position of the values 'x' on the virtual axis with enlarged segments depending on boundaries (min, max)
 */
export const getVirtualAxis = (x: number, min: number, max: number, enlargementCoefficient: number): number => {
  if (x <= min) {
    return x;
  }

  if (x >= max) {
    const vMax = max + (max - min) * (enlargementCoefficient - 1);
    return x - max + vMax;
  }

  return Math.floor(x) + (Math.floor(x) - min) * (enlargementCoefficient - 1) + (x % 1) * enlargementCoefficient;
};

export const updateAnnotationsPosition = (
  setter: Dispatch<SetStateAction<number[]>>,
  chartElement?: Element | null,
) => {
  const positions: number[] = [];
  const annotations = chartElement?.getElementsByClassName('apexcharts-xaxis-annotations');
  if (annotations && annotations.length && annotations[0]) {
    const lines = annotations[0].getElementsByTagName('line');
    if (lines && lines.length) {
      for (let i = 0; i < lines.length; i++) {
        positions.push(parseInt(lines[i].getAttribute('x1') ?? '0'));
      }
    }
  }
  setter(positions);
};

export type ScoreRank = 'low' | 'mid' | 'high';

/** The place of a score among the three marker scores; equal scores share the higher place. */
export const getScoreRank = (score: number, scores: readonly [number, number, number]): ScoreRank => {
  const ranks = ['low', 'mid', 'high'] as const;
  return ranks[[...scores].sort((first, second) => first - second).lastIndexOf(score)] ?? 'low';
};
