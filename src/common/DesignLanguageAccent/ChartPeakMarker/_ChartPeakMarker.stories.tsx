import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { expect, within } from 'storybook/test';
import { AccentThemeFrames } from '../AccentThemeFrames/AccentThemeFrames';
import { withDesignLanguageAttribute } from '../AccentThemeFrames/accent-story-themes';
import { ChartPeakMarker } from './ChartPeakMarker';

type Story = StoryObj<typeof ChartPeakMarker>;

const meta = SbDecorator({
  title: 'BuildingBlocks/DesignLanguageAccent/ChartPeakMarker',
  component: ChartPeakMarker,
});
export default { ...meta };

/** A chart RC draws itself (the board's sample): the marker placed on the point by its pixel position. */
const renderSvgChart = () => (
  <span style={{ position: 'relative', display: 'block', width: 300, maxWidth: '100%', height: 96 }}>
    <svg viewBox="0 0 300 96" style={{ position: 'absolute', inset: 0, width: 300, height: 96 }} aria-hidden="true">
      <polyline
        fill="none"
        style={{ stroke: 'var(--p500, var(--vgk-role-accent-fallback))' }}
        strokeWidth={2.5}
        strokeLinejoin="round"
        points="0,84 50,76 100,80 150,50 200,70 250,64 300,68"
      />
    </svg>
    <ChartPeakMarker left={150} top={50} testId="chart-peak-svg" />
  </span>
);

// The ApexCharts LineChart sample stays in rc-webapp: LineChart and its design-language options are rc-webapp code.
const renderSamples = () => renderSvgChart();

const expectMarkers = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  await expect(canvas.getAllByTestId('chart-peak-svg')).toHaveLength(3);
  await expect(canvas.getAllByText('Best result')).toHaveLength(3);
};

/** 1440 px: RC, IONOS and united-domains side by side. */
export const Desktop: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <AccentThemeFrames width="1440px">{renderSamples()}</AccentThemeFrames>,
  play: async ({ canvasElement }) => expectMarkers(canvasElement),
};

/** 390 px: the three themes stacked. */
export const Phone: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <AccentThemeFrames width="390px">{renderSamples()}</AccentThemeFrames>,
  play: async ({ canvasElement }) => expectMarkers(canvasElement),
};
