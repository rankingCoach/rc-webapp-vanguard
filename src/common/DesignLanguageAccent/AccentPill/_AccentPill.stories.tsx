import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { Text } from '@vanguard/Text/Text';
import { expect, within } from 'storybook/test';
import { AccentThemeFrames } from '../AccentThemeFrames/AccentThemeFrames';
import { withDesignLanguageAttribute } from '../AccentThemeFrames/accent-story-themes';
import { AccentPill } from './AccentPill';
import { ACCENT_PILL_LABELS, AccentPillKind } from './accent-pill-labels';

type Story = StoryObj<typeof AccentPill>;

const meta = SbDecorator({
  title: 'BuildingBlocks/DesignLanguageAccent/AccentPill',
  component: AccentPill,
});
export default { ...meta };

const KINDS = Object.keys(ACCENT_PILL_LABELS) as AccentPillKind[];

/** Every word of the pill, then the pill in a row as the boards place it (GST-61: the keyword at place 1). */
const renderSamples = () => (
  <>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {KINDS.map((kind) => (
        <AccentPill key={kind} kind={kind} testId={`accent-pill-${kind}`} />
      ))}
    </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
      <Text translate={false}>{'robotik kurs arad'}</Text>
      <AccentPill kind="rankOne" />
    </div>
  </>
);

const expectWords = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  for (const kind of KINDS) {
    await expect(canvas.getAllByText(ACCENT_PILL_LABELS[kind]).length).toBeGreaterThanOrEqual(3);
  }
};

/** 1440 px: RC, IONOS and united-domains side by side. */
export const Desktop: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <AccentThemeFrames width="1440px">{renderSamples()}</AccentThemeFrames>,
  play: async ({ canvasElement }) => expectWords(canvasElement),
};

/** 390 px: the three themes stacked. */
export const Phone: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <AccentThemeFrames width="390px">{renderSamples()}</AccentThemeFrames>,
  play: async ({ canvasElement }) => expectWords(canvasElement),
};
