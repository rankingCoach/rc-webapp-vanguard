import { expect, waitFor } from 'storybook/test';

export const getYAxisLabels = (canvasElement: HTMLElement): string[] =>
  Array.from(canvasElement.querySelectorAll('.apexcharts-yaxis-label tspan'), (label) => label.textContent.trim()).sort(
    (a, b) => Number(a) - Number(b),
  );

export const expectShownXAxisLabelCountAndNoRotation = (
  canvasElement: HTMLElement,
  shownCount: { min: number; max: number },
): Promise<void> =>
  waitFor(() => {
    const labels = Array.from(canvasElement.querySelectorAll('.apexcharts-xaxis-label'));
    const shown = labels.filter((label) => label.querySelector('tspan')?.textContent.trim());
    expect(shown.length).toBeGreaterThanOrEqual(shownCount.min);
    expect(shown.length).toBeLessThanOrEqual(shownCount.max);
    expect(labels.filter((label) => label.getAttribute('transform')?.includes('rotate('))).toHaveLength(0);
  });

export const expectHeaderAbovePlot = (canvasElement: HTMLElement): Promise<void> =>
  waitFor(() => {
    const header = canvasElement.querySelector('.barChart-header');
    const plot = canvasElement.querySelector('.apexcharts-grid');
    expect(header).not.toBeNull();
    expect(plot).not.toBeNull();
    expect(header.getBoundingClientRect().bottom).toBeLessThanOrEqual(plot.getBoundingClientRect().top);
  });

const STACK_TOPS_CLIP = 'clipPath[id^="vg-stack-tops-"]';
const SERIES_GROUPS = '.apexcharts-bar-series > .apexcharts-series';

interface TopSegment {
  series: number;
  category: number;
}

const toViewport = (bar: SVGGraphicsElement, x: number, y: number): DOMPoint =>
  new DOMPoint(x, y).matrixTransform(bar.getScreenCTM());

export const expectStackTopsClip = (
  canvasElement: HTMLElement,
  expected: { columns: number; seriesCount: number },
): Promise<void> =>
  waitFor(() => {
    const clips = canvasElement.querySelectorAll(STACK_TOPS_CLIP);
    expect(clips).toHaveLength(1);
    expect(clips[0].querySelectorAll('path')).toHaveLength(expected.columns);
    const groups = Array.from(canvasElement.querySelectorAll(SERIES_GROUPS));
    expect(groups).toHaveLength(expected.seriesCount);
    for (const group of groups) {
      expect(group).toHaveAttribute('clip-path', `url(#${clips[0].id})`);
    }
  });

export const expectNoStackTopsClip = (canvasElement: HTMLElement, expected: { seriesCount: number }): Promise<void> =>
  waitFor(() => {
    expect(canvasElement.querySelectorAll(STACK_TOPS_CLIP)).toHaveLength(0);
    const groups = Array.from(canvasElement.querySelectorAll(SERIES_GROUPS));
    expect(groups).toHaveLength(expected.seriesCount);
    expect(groups.filter((group) => group.hasAttribute('clip-path'))).toHaveLength(0);
  });

export const expectRoundedColumnTops = (canvasElement: HTMLElement, topSegments: TopSegment[]): Promise<void> =>
  waitFor(
    () => {
      for (const { series, category } of topSegments) {
        const bar = canvasElement.querySelector<SVGGraphicsElement>(
          `.apexcharts-bar-area[index="${series}"][j="${category}"]`,
        );
        expect(bar).not.toBeNull();
        const { x, y, width, height } = bar.getBBox();
        const corner = toViewport(bar, x + 1, y + 1);
        const topCentre = toViewport(bar, x + width / 2, y + 1);
        const bottomLeft = toViewport(bar, x + 1, y + height - 1);
        expect(document.elementFromPoint(corner.x, corner.y)?.classList.contains('apexcharts-bar-area')).toBe(false);
        expect(document.elementFromPoint(topCentre.x, topCentre.y)).toBe(bar);
        expect(document.elementFromPoint(bottomLeft.x, bottomLeft.y)).toBe(bar);
      }
    },
    { timeout: 5000 },
  );
