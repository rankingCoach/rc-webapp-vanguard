import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { expect, within } from 'storybook/test';
import { AccentThemeFrames } from '../AccentThemeFrames/AccentThemeFrames';
import { withDesignLanguageAttribute } from '../AccentThemeFrames/accent-story-themes';
import { FreshDot } from './FreshDot';

type Story = StoryObj<typeof FreshDot>;

const meta = SbDecorator({
  title: 'BuildingBlocks/DesignLanguageAccent/FreshDot',
  component: FreshDot,
});
export default { ...meta };

const rowStyle = { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 } as const;

/** An unseen file above a seen one (DRV-40): the dot sits beside the bold title, the seen row keeps the indent. */
const renderSamples = () => (
  <>
    <div style={rowStyle}>
      <FreshDot testId="fresh-dot-file" />
      <Text fontWeight={FontWeights.bold} translate={false}>
        {'preisliste-2027.xlsx'}
      </Text>
      <span style={{ marginLeft: 'auto' }}>
        <Text type={TextTypes.textCaption} translate={false}>
          {'heute'}
        </Text>
      </span>
    </div>
    <div style={{ ...rowStyle, paddingLeft: 16 }}>
      <Text translate={false}>{'Logo.svg'}</Text>
      <span style={{ marginLeft: 'auto' }}>
        <Text type={TextTypes.textCaption} translate={false}>
          {'3. Dez.'}
        </Text>
      </span>
    </div>
  </>
);

const expectDots = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  await expect(canvas.getAllByRole('img', { name: 'New' })).toHaveLength(3);
};

/** 1440 px: RC, IONOS and united-domains side by side. */
export const Desktop: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <AccentThemeFrames width="1440px">{renderSamples()}</AccentThemeFrames>,
  play: async ({ canvasElement }) => expectDots(canvasElement),
};

/** 390 px: the three themes stacked. */
export const Phone: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <AccentThemeFrames width="390px">{renderSamples()}</AccentThemeFrames>,
  play: async ({ canvasElement }) => expectDots(canvasElement),
};
