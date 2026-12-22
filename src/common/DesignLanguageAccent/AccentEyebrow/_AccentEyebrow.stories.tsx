import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { FontWeights, Text } from '@vanguard/Text/Text';
import { expect, within } from 'storybook/test';
import { AccentThemeFrames } from '../AccentThemeFrames/AccentThemeFrames';
import { withDesignLanguageAttribute } from '../AccentThemeFrames/accent-story-themes';
import { AccentEyebrow } from './AccentEyebrow';

type Story = StoryObj<typeof AccentEyebrow>;

const meta = SbDecorator({
  title: 'BuildingBlocks/DesignLanguageAccent/AccentEyebrow',
  component: AccentEyebrow,
});
export default { ...meta };

/** On white, with the sparkle, and over the title of an offer card in the chat (SWP-83), on the tint and on -soft. */
const renderSamples = () => (
  <>
    <AccentEyebrow testId="accent-eyebrow-plain" />
    <AccentEyebrow withSparkle />
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        padding: 12,
        borderRadius: 12,
        // $bg-neutral-subtle of src/styles/_surfaces.scss
        background: 'rgba(var(--n500-rgb), 0.08)',
      }}
    >
      <AccentEyebrow />
      <Text fontWeight={FontWeights.bold} translate={false}>
        {'Google Drive verbinden'}
      </Text>
    </div>
    <div
      style={{ padding: 12, borderRadius: 12, background: 'var(--agent-accent-light, light-dark(#fff1cc, #464438))' }}
    >
      <AccentEyebrow />
    </div>
  </>
);

const expectEyebrows = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  await expect(canvas.getAllByText('ADO suggests')).toHaveLength(12);
};

/** 1440 px: RC, IONOS and united-domains side by side. */
export const Desktop: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <AccentThemeFrames width="1440px">{renderSamples()}</AccentThemeFrames>,
  play: async ({ canvasElement }) => expectEyebrows(canvasElement),
};

/** 390 px: the three themes stacked. */
export const Phone: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <AccentThemeFrames width="390px">{renderSamples()}</AccentThemeFrames>,
  play: async ({ canvasElement }) => expectEyebrows(canvasElement),
};
