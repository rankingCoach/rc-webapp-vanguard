import type { Meta } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';

import { BarChart } from './BarChart';
import { Default as DefaultStory } from './stories/Default.story';
import type { Story } from './stories/_BarChart.default';

const meta = { title: 'Vanguard/BarChart/Total layout', component: BarChart } satisfies Meta<typeof BarChart>;
export default meta;

const totalLayout = (look: string | null): Story => ({
  args: DefaultStory.args,
  beforeEach: () => {
    const body = document.body;
    const previousLook = body.getAttribute('data-design-language');
    if (look === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', look);
    return () => {
      if (previousLook === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previousLook);
    };
  },
  render: (args) => (
    <div style={{ width: 820 }}>
      <BarChart {...args} testId="chart-with-total" />
      <BarChart {...args} testId="chart-without-total" showBigLegend={false} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const withTotal = canvas.getByTestId('chart-with-total');
    const withoutTotal = canvas.getByTestId('chart-without-total');
    const header = withTotal.querySelector('.barChart-header')!;
    expect(header).toHaveTextContent('2.79K');
    expect(withoutTotal.querySelector('.barChart-header')).toBeNull();

    await waitFor(() => {
      expect(withTotal.querySelectorAll('.apexcharts-bar-area')).toHaveLength(5);
      expect(withoutTotal.querySelectorAll('.apexcharts-bar-area')).toHaveLength(5);
    });
    const withTotalSvg = withTotal.querySelector<SVGSVGElement>('.apexcharts-svg')!;
    const withoutTotalSvg = withoutTotal.querySelector<SVGSVGElement>('.apexcharts-svg')!;
    expect(withTotalSvg.getBoundingClientRect().height).toBe(250);
    expect(withoutTotalSvg.getBoundingClientRect().height).toBe(250);
    expect(withoutTotal.getBoundingClientRect().height).toBe(265);
    expect(withoutTotal.children).toHaveLength(1);
    expect(withoutTotal.firstElementChild).toContainElement(withoutTotalSvg);
    expect(withoutTotalSvg.getBoundingClientRect().top).toBe(withoutTotal.getBoundingClientRect().top);

    const gridLines = [...withTotal.querySelectorAll('.apexcharts-gridline')];
    expect(gridLines.length).toBeGreaterThan(0);
    const plotTop = Math.min(...gridLines.map((line) => line.getBoundingClientRect().top));
    expect(header.getBoundingClientRect().bottom).toBeLessThanOrEqual(plotTop);
  },
});

export const Classic = totalLayout(null);
export const DesignLanguage = totalLayout('');
export const Default = totalLayout('default');
