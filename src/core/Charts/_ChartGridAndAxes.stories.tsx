import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { AreaChart } from './AreaChart/AreaChart';
import { BarChart } from './BarChart/BarChart';
import { LineChartBase } from './LineChart/LineChart';

const DAY = 86_400_000;
const START = Date.UTC(2026, 0, 5);
const points: [number, number][] = [12, 30, 18, 44, 27].map((value, index) => [START + index * DAY, value]);

/** The colours a chart may use, resolved by the browser in the same place as the charts. */
const inks = {
  hairline: 'var(--fn-divider-gl, #e6eaf0)',
  'dark-line': 'color-mix(in srgb, var(--fn-fg) 10%, transparent)',
  'default-line': 'var(--vgk-role-line)',
  'dashed-line': 'color-mix(in srgb, var(--fn-shadow) 20%, transparent)',
  label: 'var(--fn-fg-light)',
};

const meta = {
  title: 'Vanguard/Charts/Grid and axes',
  render: () => (
    <div style={{ width: 640 }}>
      <BarChart
        testId="bar"
        series={[{ name: 'Visits', data: [25, 50, 75] }]}
        categories={['Jan', 'Feb', 'Mar']}
        showLegend={false}
        showBigLegend={false}
        customLegendItems={[]}
      />
      <div data-testid="area">
        <AreaChart series={[{ name: 'Visits', data: points }]} />
      </div>
      <div data-testid="line">
        <LineChartBase series={[{ name: 'Visits', data: points }]} />
      </div>
      {Object.entries(inks).map(([name, color]) => (
        <i key={name} data-testid={name} style={{ color }} />
      ))}
    </div>
  ),
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const inLook = (
  look: '' | 'default' | null,
  scheme: 'light' | 'dark',
  grid: keyof typeof inks,
  lineGrid: keyof typeof inks,
): Story => ({
  globals: { theme: scheme },
  beforeEach: () => {
    const { body } = document;
    const previous = body.getAttribute('data-design-language');
    if (look === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', look);
    return () => {
      if (previous === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previous);
    };
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', scheme));
    const ink = (name: keyof typeof inks) => getComputedStyle(canvas.getByTestId(name)).color;
    const styles = (chart: string, selector: string) =>
      [...canvas.getByTestId(chart).querySelectorAll(selector)].map((element) => getComputedStyle(element));
    await waitFor(
      () => {
        for (const chart of ['bar', 'area', 'line']) {
          const lines = styles(chart, '.apexcharts-gridline');
          expect(lines.length, `${chart} grid`).toBeGreaterThan(0);
          expect(new Set(lines.map((line) => line.stroke)), `${chart} grid`).toEqual(
            new Set([ink(chart === 'line' ? lineGrid : grid)]),
          );
          if (chart === 'area') continue; // it has no axis labels
          const labels = styles(chart, '.apexcharts-xaxis-label, .apexcharts-yaxis-label');
          expect(labels.length, `${chart} labels`).toBeGreaterThan(0);
          expect(new Set(labels.map((label) => `${label.fill} ${label.fontSize}`)), `${chart} labels`).toEqual(
            new Set([`${ink('label')} 11px`]),
          );
        }
        expect(new Set(styles('bar', '.apexcharts-xaxis-tick').map((tick) => tick.stroke))).toEqual(
          new Set([ink(grid)]),
        );
        expect(styles('line', '.apexcharts-gridline')[0].strokeDasharray).toBe('3px');
      },
      { timeout: 5000 },
    );
  },
});

export const Classic = inLook(null, 'light', 'hairline', 'dashed-line');
export const ClassicDark = inLook(null, 'dark', 'dark-line', 'dashed-line');
export const DesignLanguage = inLook('', 'light', 'hairline', 'dashed-line');
export const DesignLanguageDark = inLook('', 'dark', 'dark-line', 'dashed-line');
export const DefaultLook = inLook('default', 'light', 'default-line', 'dashed-line');
