import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { ModalStepper } from "./ModalStepper";
import { Story } from "./stories/_ModalStepper.default";
import { ModalStepperStory as _ModalStepperStory } from "./stories/ModalStepperStory.story";
import { ModalStepperBasicStory as _ModalStepperBasicStory } from "./stories/ModalStepperBasicStory.story";
import { WithHiddenSteps as _WithHiddenSteps } from "./stories/WithHiddenSteps.story";
import { WithAMixOfVisibleAndHidden as _WithAMixOfVisibleAndHidden } from "./stories/WithAMixOfVisibleAndHidden.story";
import { ModalStepperWithFirstHidden as _ModalStepperWithFirstHidden } from "./stories/ModalStepperWithFirstHidden.story";
import { ModalStepperBottomVariant as _ModalStepperBottomVariant } from "./stories/ModalStepperBottomVariant.story";
import { GaTutorial as _GaTutorial } from "./stories/GaTutorial.story";

export default {
  ...SbDecorator({
    title: "Vanguard/Modal/ModalStepper",
    component: ModalStepper,
    opts: {
      withRedux: true
    }
  }),
};

export const ModalStepperStory: Story = { ..._ModalStepperStory };
export const ModalStepperBasicStory: Story = { ..._ModalStepperBasicStory };
export const WithHiddenSteps: Story = { ..._WithHiddenSteps };
export const WithAMixOfVisibleAndHidden: Story = { ..._WithAMixOfVisibleAndHidden };
export const ModalStepperWithFirstHidden: Story = { ..._ModalStepperWithFirstHidden };
export const ModalStepperBottomVariant: Story = { ..._ModalStepperBottomVariant };
export const GaTutorial: Story = { ..._GaTutorial };

export const HostlessCounterInk: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <ModalStepper variant="bottom" steps={[
      { name: 'one', component: <div>First step</div> },
      { name: 'two', component: <div>Second step</div> },
    ]} />
  ),
  play: ({ canvasElement }) => {
    const counter = within(canvasElement).getByText(/1\s*\/\s*2/);
    const read = () => getComputedStyle(counter).color;
    const paint = readPresetStyles(read);
    expect(paint.defaultLookLight).toBe('oklch(0.556 0 0)');
    expect(paint.defaultLookDark).toBe('oklch(0.708 0 0)');
    counter.style.setProperty('--n400', '#123456');
    expect(readPresetStyles(read).defaultLookLight).toBe('rgb(18, 52, 86)');
  },
};
