import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { expect, within } from 'storybook/test';
import { AccentThemeFrames } from '../AccentThemeFrames/AccentThemeFrames';
import { withDesignLanguageAttribute } from '../AccentThemeFrames/accent-story-themes';
import { AccentSoftBand } from './AccentSoftBand';

type Story = StoryObj<typeof AccentSoftBand>;

const meta = SbDecorator({
  title: 'BuildingBlocks/DesignLanguageAccent/AccentSoftBand',
  component: AccentSoftBand,
});
export default { ...meta };

/** The one line that sums up what ADO did (GST-33 sample), the counted part bold through an HTML replacement. */
const renderSamples = () => (
  <>
    <AccentSoftBand
      text="ADO corrected %entries% this week."
      replacements={{ entries: '<b>4 Einträge</b>' }}
      testId="accent-soft-band"
    />
    <AccentSoftBand text="ADO answered every review of the last month and kept the profile up to date across all directories." />
  </>
);

const expectBands = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  await expect(canvas.getAllByTestId('accent-soft-band')).toHaveLength(3);
  await expect(canvas.getAllByText('4 Einträge')).toHaveLength(3);
};

/** 1440 px: RC, IONOS and united-domains side by side. */
export const Desktop: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <AccentThemeFrames width="1440px">{renderSamples()}</AccentThemeFrames>,
  play: async ({ canvasElement }) => expectBands(canvasElement),
};

/** 390 px: the three themes stacked; the long line wraps beside the disc. */
export const Phone: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <AccentThemeFrames width="390px">{renderSamples()}</AccentThemeFrames>,
  play: async ({ canvasElement }) => expectBands(canvasElement),
};
