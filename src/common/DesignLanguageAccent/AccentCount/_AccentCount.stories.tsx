import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { Text } from '@vanguard/Text/Text';
import { expect, within } from 'storybook/test';
import { AccentThemeFrames } from '../AccentThemeFrames/AccentThemeFrames';
import { withDesignLanguageAttribute } from '../AccentThemeFrames/accent-story-themes';
import { AccentCount } from './AccentCount';

type Story = StoryObj<typeof AccentCount>;

const meta = SbDecorator({
  title: 'BuildingBlocks/DesignLanguageAccent/AccentCount',
  component: AccentCount,
});
export default { ...meta };

/** The count beside a label (GST-80 "Ohne Antwort 3", GST-55 the drafts waiting), a two-digit count, and 0 (nothing). */
const renderSamples = () => (
  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <Text translate={false}>{'Ohne Antwort'}</Text>
      <AccentCount count={3} testId="accent-count-unanswered" />
    </span>
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <Text translate={false}>{'Entwürfe ansehen'}</Text>
      <AccentCount count={12} accessibleText={<Text translate={false}>{'12 Entwürfe warten'}</Text>} />
    </span>
    <AccentCount count={0} testId="accent-count-zero" />
  </div>
);

const expectCounts = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  await expect(canvas.getAllByTestId('accent-count-unanswered')).toHaveLength(3);
  await expect(canvas.getAllByText('12 Entwürfe warten')).toHaveLength(3);
  await expect(canvas.queryByTestId('accent-count-zero')).toBeNull();
};

/** 1440 px: RC, IONOS and united-domains side by side. */
export const Desktop: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <AccentThemeFrames width="1440px">{renderSamples()}</AccentThemeFrames>,
  play: async ({ canvasElement }) => expectCounts(canvasElement),
};

/** 390 px: the three themes stacked. */
export const Phone: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <AccentThemeFrames width="390px">{renderSamples()}</AccentThemeFrames>,
  play: async ({ canvasElement }) => expectCounts(canvasElement),
};
