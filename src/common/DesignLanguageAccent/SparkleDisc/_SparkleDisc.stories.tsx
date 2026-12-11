import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Text } from '@vanguard/Text/Text';
import { expect, within } from 'storybook/test';
import { AccentThemeFrames } from '../AccentThemeFrames/AccentThemeFrames';
import { withDesignLanguageAttribute } from '../AccentThemeFrames/accent-story-themes';
import { SparkleDisc } from './SparkleDisc';
import { useSparkleDiscButtonIcon } from './use-sparkle-disc-button-icon';

type Story = StoryObj<typeof SparkleDisc>;

const meta = SbDecorator({
  title: 'BuildingBlocks/DesignLanguageAccent/SparkleDisc',
  component: SparkleDisc,
});
export default { ...meta };

/** On a Vanguard Button (GST-44 "Mit ADO bearbeiten"): the button keeps its kind, the disc is its icon. */
const ButtonsWithSparkleDisc = () => {
  const sparkleDisc = useSparkleDiscButtonIcon();
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      <Button
        type={ButtonTypes.muted}
        size={ButtonSizes.small}
        rounded
        translate={false}
        {...sparkleDisc}
        testId="sparkle-button-muted"
      >
        {'Mit ADO bearbeiten'}
      </Button>
      <Button
        type={ButtonTypes.primary}
        size={ButtonSizes.small}
        rounded
        translate={false}
        {...sparkleDisc}
        testId="sparkle-button-primary"
      >
        {'Optimieren'}
      </Button>
    </div>
  );
};

/** The 16 and 20 px discs before a text ADO wrote (SWP-03 "4 Einträge aufgezeichnet"), and the disc on buttons. */
const renderSamples = () => (
  <>
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <SparkleDisc testId="sparkle-disc-16" />
      <Text translate={false}>{'4 Einträge aufgezeichnet'}</Text>
    </span>
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <SparkleDisc size={20} testId="sparkle-disc-20" />
      <Text translate={false}>{'ADO erledigt 2 Aufgaben für dich'}</Text>
    </span>
    <ButtonsWithSparkleDisc />
  </>
);

const expectDiscs = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  const discs = canvas.getAllByTestId('sparkle-disc-16');
  await expect(discs).toHaveLength(3);
  await expect(discs[0]).toHaveAttribute('aria-hidden', 'true');
  await expect(canvas.getAllByRole('button', { name: 'Mit ADO bearbeiten' })).toHaveLength(3);
};

/** 1440 px: RC, IONOS and united-domains side by side. */
export const Desktop: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <AccentThemeFrames width="1440px">{renderSamples()}</AccentThemeFrames>,
  play: async ({ canvasElement }) => expectDiscs(canvasElement),
};

/** 390 px: the three themes stacked. */
export const Phone: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <AccentThemeFrames width="390px">{renderSamples()}</AccentThemeFrames>,
  play: async ({ canvasElement }) => expectDiscs(canvasElement),
};
