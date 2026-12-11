import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { expect, within } from 'storybook/test';
import { AccentThemeFrames } from '../AccentThemeFrames/AccentThemeFrames';
import { withDesignLanguageAttribute } from '../AccentThemeFrames/accent-story-themes';
import { AdoIconTile } from './AdoIconTile';

type Story = StoryObj<typeof AdoIconTile>;

const meta = SbDecorator({
  title: 'BuildingBlocks/DesignLanguageAccent/AdoIconTile',
  component: AdoIconTile,
});
export default { ...meta };

/** The three sizes with the sparkle and ADO's mark, then the tile of an idea card (SWP-10). */
const renderSamples = () => (
  <>
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
      <AdoIconTile size="small" />
      <AdoIconTile />
      <AdoIconTile size="large" />
      <AdoIconTile glyph="ado-mark" size="small" />
      <AdoIconTile glyph="ado-mark" />
      <AdoIconTile glyph="ado-mark" size="large" accessibleLabel="Suggestion from ADO" testId="ado-icon-tile-named" />
    </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
      <AdoIconTile size="small" testId="ado-icon-tile-idea" />
      <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <Text fontWeight={FontWeights.bold} translate={false}>
          {'Öffnungszeiten vor Feiertagen prüfen'}
        </Text>
        <Text type={TextTypes.textCaption} translate={false}>
          {'Vorschlag von ADO'}
        </Text>
      </span>
    </div>
  </>
);

const expectTiles = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  await expect(canvas.getAllByRole('img', { name: 'Suggestion from ADO' })).toHaveLength(3);
  await expect(canvas.getAllByTestId('ado-icon-tile-idea')[0]).toHaveAttribute('aria-hidden', 'true');
};

/** 1440 px: RC, IONOS and united-domains side by side. */
export const Desktop: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <AccentThemeFrames width="1440px">{renderSamples()}</AccentThemeFrames>,
  play: async ({ canvasElement }) => expectTiles(canvasElement),
};

/** 390 px: the three themes stacked. */
export const Phone: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <AccentThemeFrames width="390px">{renderSamples()}</AccentThemeFrames>,
  play: async ({ canvasElement }) => expectTiles(canvasElement),
};
