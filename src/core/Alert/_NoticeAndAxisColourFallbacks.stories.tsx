import type { Meta, StoryObj } from '@storybook/react-vite';
import { BarChart } from '@vanguard/Charts/BarChart/BarChart';
import { InfoBox } from '@vanguard/InfoBox/InfoBox';
import { expect, waitFor, within } from 'storybook/test';
import { Alert } from './Alert';

const meta = {
  title: 'Vanguard/Alert/Notice and axis colour fallbacks',
  component: Alert,
  args: { type: 'danger', children: 'Changes could not be saved.' },
  render: ({ children }) => (
    <div className="react-container" data-testid="notice-and-axis-colours">
      <InfoBox title="Traffic summary" description="Weekly report" />
      <Alert type="danger">{children}</Alert>
      <Alert type="warn">Reports may be delayed.</Alert>
      <Alert type="success">Report published.</Alert>
      <div style={{ width: 540 }}>
        <BarChart
          testId="colour-chart"
          series={[{ name: 'Visits', data: [25, 50, 75] }]}
          categories={['Jan', 'Feb', 'Mar']}
          showLegend={false}
          showBigLegend={false}
          customLegendItems={[]}
        />
      </div>
    </div>
  ),
  beforeEach: () => {
    const { body } = document;
    const previous = body.getAttribute('data-design-language');
    body.setAttribute('data-design-language', '');
    return () => {
      if (previous === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previous);
    };
  },
} satisfies Meta<typeof Alert>;
export default meta;
type Story = StoryObj<typeof meta>;

const checkColours = (
  scheme: 'light' | 'dark',
  axis: string,
  notice: { title: string; description: string },
  alertText: string,
  icons: [danger: string, warning: string, success: string],
): Story['play'] => async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', scheme));
  const root = canvas.getByTestId('notice-and-axis-colours');
  const chart = canvas.getByTestId('colour-chart');
  const readColours = () => ({
    xAxis: getComputedStyle(chart.querySelector('.apexcharts-xaxis-label')!).fill,
    yAxis: getComputedStyle(chart.querySelector('.apexcharts-yaxis-label')!).fill,
  });
  // Only the default look paints the notice and the alert from their knobs; the empty attribute keeps the classic ones.
  const expectNoticeColours = async (colours: { title: string; description: string; text: string; icons: string[] }) => {
    document.body.setAttribute('data-design-language', 'default');
    try {
      await waitFor(() => expect({
        title: getComputedStyle(canvas.getByText('Traffic summary')).color,
        description: getComputedStyle(canvas.getByText('Weekly report')).color,
        text: getComputedStyle(canvas.getByText('Reports may be delayed.')).color,
        icons: ['danger', 'warn', 'success'].map((type) =>
          getComputedStyle(root.querySelector(`[data-slot="alert"][data-type="${type}"]`)!, '::before').backgroundColor,
        ),
      }).toEqual(colours));
    } finally {
      document.body.setAttribute('data-design-language', '');
    }
  };
  const theme = {
    '--fn-fg': '#123456',
    '--fn-fg-light': '#234567',
    '--e500': '#345678',
    '--w500': '#456789',
    '--s500': '#56789a',
  };

  try {
    Object.keys(theme).forEach((name) => root.style.setProperty(name, 'initial'));
    await waitFor(() => expect(readColours()).toEqual({
      xAxis: axis,
      yAxis: axis,
    }));
    await expectNoticeColours({ ...notice, text: alertText, icons });

    Object.entries(theme).forEach(([name, value]) => root.style.setProperty(name, value));
    await waitFor(() => expect(readColours()).toEqual({
      xAxis: 'rgb(35, 69, 103)',
      yAxis: 'rgb(35, 69, 103)',
    }));
    await expectNoticeColours({
      title: 'rgb(18, 52, 86)',
      description: 'rgb(18, 52, 86)',
      text: 'rgb(18, 52, 86)',
      icons: ['rgb(52, 86, 120)', 'rgb(69, 103, 137)', 'rgb(86, 120, 154)'],
    });
  } finally {
    Object.keys(theme).forEach((name) => root.style.removeProperty(name));
  }
};

export const Light: Story = {
  globals: { theme: 'light' },
  play: checkColours('light', 'rgb(80, 101, 134)', { title: 'oklch(0.145 0 0)', description: 'oklch(0.556 0 0)' }, 'oklch(0.145 0 0)', [
    'oklch(0.577 0.245 27.325)', 'rgb(219, 125, 10)', 'rgb(27, 161, 56)',
  ]),
};

export const Dark: Story = {
  globals: { theme: 'dark' },
  play: checkColours('dark', 'rgb(185, 197, 216)', { title: 'oklch(0.985 0 0)', description: 'oklch(0.708 0 0)' }, 'oklch(0.985 0 0)', [
    'oklch(0.704 0.191 22.216)', 'rgb(239, 135, 0)', 'rgb(54, 195, 79)',
  ]),
};
