import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { AgentFace } from './AgentFace';
import styles from './AgentFace.module.scss';
import { ALL_MOODS, Story } from './stories/_AgentFace.default';
import { AmbientIdle as _AmbientIdle } from './stories/AmbientIdle.story';
import { ChatFlow as _ChatFlow } from './stories/ChatFlow.story';
import { Debug as _Debug } from './stories/Debug.story';
import { EyeTracking as _EyeTracking } from './stories/EyeTracking.story';
import { Happy as _Happy } from './stories/Happy.story';
import { Idle as _Idle } from './stories/Idle.story';
import { IdleMotion as _IdleMotion } from './stories/IdleMotion.story';
import { MoodCycle as _MoodCycle } from './stories/MoodCycle.story';
import { Moods as _Moods } from './stories/Moods.story';
import { Playground as _Playground } from './stories/Playground.story';
import { Reading as _Reading } from './stories/Reading.story';
import { Sizes as _Sizes } from './stories/Sizes.story';
import { SpeechBubble as _SpeechBubble } from './stories/SpeechBubble.story';
import { Success as _Success } from './stories/Success.story';
import { Themes as _Themes } from './stories/Themes.story';
import { Thinking as _Thinking } from './stories/Thinking.story';
import { Voice as _Voice } from './stories/Voice.story';
import { Waiting as _Waiting } from './stories/Waiting.story';
import { WaveTuning as _WaveTuning } from './stories/WaveTuning.story';

export default {
  ...SbDecorator({
    title: 'agent/AgentFace',
    component: AgentFace,
    extra: {
      argTypes: {
        mood: {
          control: { type: 'select' },
          options: ALL_MOODS,
          description: 'Controlled mood. Drive from app state.',
          table: { defaultValue: { summary: 'happy' }, category: 'State' },
        },
        size: {
          control: { type: 'range', min: 60, max: 400, step: 10 },
          description: 'Square size of the face (px when number).',
          table: { defaultValue: { summary: '340' }, category: 'Layout' },
        },
        blink: {
          control: { type: 'boolean' },
          description: 'Idle blink animation (suppressed during thinking + idle modes).',
          table: { defaultValue: { summary: 'true' }, category: 'Idle motion' },
        },
        float: {
          control: { type: 'boolean' },
          description: "Idle floating 'bob' on the whole face.",
          table: { defaultValue: { summary: 'true' }, category: 'Idle motion' },
        },
        eyeTracking: {
          control: { type: 'boolean' },
          description: 'Eye follows the cursor anywhere on the page (capped by MAX_FOLLOW).',
          table: { defaultValue: { summary: 'true' }, category: 'Idle motion' },
        },
        debug: {
          control: { type: 'boolean' },
          description: 'Show 4 draggable mouth points + live coordinate readout (authoring aid).',
          table: { defaultValue: { summary: 'false' }, category: 'Authoring' },
        },
        bubbleText: {
          control: { type: 'text' },
          description: 'Speech bubble text. Non-empty value auto-enables the bubble.',
          table: { category: 'Speech bubble' },
        },
        bubbleOpen: {
          control: { type: 'boolean' },
          description: 'Explicit show/hide override. Undefined = auto (derived from bubbleText).',
          table: { category: 'Speech bubble' },
        },
        wave: { table: { disable: true } },
        className: { table: { disable: true } },
        style: { table: { disable: true } },
      },
      parameters: {
        docs: {
          description: {
            component: `
**AgentFace** — the animated arrow-face SVG character for the Ado AI assistant.

A fully controlled component: the only prop driving expression is \`mood\`. Internally, the
component runs ONE persistent \`requestAnimationFrame\` loop alongside CSS \`transition: d\`
morphs — the loop handles cursor-follow eye tracking, the waiting sine wave, and the
success checkmark draw, while CSS handles the rest of the mouth/eye/body transitions.

Seven moods are available — see the **Moods** story to compare them side-by-side, or each
individual mood story for a dedicated isolated view.

The character also reacts to direct interaction:
- **Hovering** the face triggers a *scared flinch* recoil.
- **Mouse movement** anywhere on the page subtly pulls the eye (cap: 5 SVG units).

Designed to be dropped into any state-driven UI:
- Input gains focus → \`waiting\`
- API call dispatched → \`thinking\`
- Streaming/reading server response → \`reading\`
- Done → \`success\` → back to \`idle\`
`,
          },
        },
      },
    },
  }),
};

export const Playground: Story = { ..._Playground };
export const Moods: Story = { ..._Moods };
export const Idle: Story = { ..._Idle };
export const Happy: Story = { ..._Happy };
export const Thinking: Story = { ..._Thinking };
export const Waiting: Story = { ..._Waiting };
export const Reading: Story = { ..._Reading };
export const Success: Story = { ..._Success };
export const Voice: Story = { ..._Voice };
export const MoodCycle: Story = { ..._MoodCycle };
export const ChatFlow: Story = { ..._ChatFlow };
export const Sizes: Story = { ..._Sizes };
export const Themes: Story = { ..._Themes };
export const SpeechBubble: Story = { ..._SpeechBubble };
export const EyeTracking: Story = { ..._EyeTracking };
export const IdleMotion: Story = { ..._IdleMotion };
export const WaveTuning: Story = { ..._WaveTuning };
export const Debug: Story = { ..._Debug };
export const AmbientIdle: Story = { ..._AmbientIdle };

export const HostlessPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="agent-face-paint-probe" style={{ padding: 140 }}>
      <AgentFace mood="happy" size={80} bubbleText="Ready" />
      <AgentFace mood="voice" size={80} bubbleText="Listening" bubblePlacement="aboveRight" />
    </div>
  ),
  play: ({ canvasElement }) => {
    const wrapper = within(canvasElement).getByTestId('agent-face-paint-probe');
    const canvas = within(wrapper);
    const bubbles = [canvas.getByText('Ready'), canvas.getByText('Listening')];
    const first = (className: string) => wrapper.querySelector(`.${className}`)!;
    const read = () => ({
      gradient: [styles.gradStart, styles.gradEnd].map((name) => getComputedStyle(first(name)).stopColor),
      face: [
        getComputedStyle(first(styles.eye)).fill,
        getComputedStyle(wrapper.querySelector(`.${styles.voice} .${styles.voiceBar}`)!).stroke,
      ],
      bubbles: bubbles.map((bubble) => {
        const style = getComputedStyle(bubble);
        return { fill: style.backgroundColor, ink: style.color, gradient: style.backgroundImage, shadow: style.boxShadow };
      }),
    });
    const looks = readPresetStyles(read);
    for (const [actual, glow, feature] of [
      [looks.defaultLookLight, 'rgb(0, 172, 231)', 'oklch(1 0 0)'],
      [looks.defaultLookDark, 'rgb(52, 223, 223)', 'oklch(0.985 0 0)'],
    ] as const) {
      expect(actual.gradient).toEqual(['rgb(0, 73, 93)', glow]);
      expect(actual.face).toEqual([feature, feature]);
      for (const bubble of actual.bubbles) {
        expect(bubble.fill).toBe('rgb(0, 73, 93)');
        expect(bubble.ink).toBe(feature);
        expect(bubble.gradient).toContain('radial-gradient(');
        expect(bubble.shadow).not.toBe('none');
      }
    }

    for (const [name, value] of Object.entries({
      '--agent-face-gradient-start': '#123456', '--agent-face-gradient-end': '#234567', '--agent-face-feature': '#345678',
      '--agent-face-gradient-start-rgb': '22, 33, 44', '--agent-face-gradient-end-rgb': '55, 66, 77',
    })) wrapper.style.setProperty(name, value);
    const hosted = readPresetStyles(read);
    expect(hosted.defaultLookLight).toEqual(hosted.designLanguageLight);
    expect(hosted.defaultLookDark).toEqual(hosted.designLanguageDark);
  },
};
