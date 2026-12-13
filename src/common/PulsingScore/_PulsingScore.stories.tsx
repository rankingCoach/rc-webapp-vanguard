import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { PulsingScore } from './PulsingScore';

const meta = {
  title: 'Components/PulsingScore',
  component: PulsingScore,
  args: { score: 50, color: 'green' },
} satisfies Meta<typeof PulsingScore>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PulsingScoreStory: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('50%')).toBeVisible();
  },
};

export const HostlessStatusPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="pulsing-score-probe">
      <PulsingScore color="green" score={90} />
      <PulsingScore color="yellow" score={50} />
      <PulsingScore color="red" score={20} />
    </div>
  ),
  play: ({ canvasElement }) => {
    const wrapper = within(canvasElement).getByTestId('pulsing-score-probe');
    const canvas = within(wrapper);
    const labels = ['90%', '50%', '20%'].map((name) => canvas.getByText(name));
    const read = () => labels.map((label) => {
      const score = label.parentElement!;
      return {
        fill: getComputedStyle(score).backgroundColor,
        ink: getComputedStyle(label).color,
        halos: [getComputedStyle(score, '::before').backgroundColor, getComputedStyle(score, '::after').backgroundColor],
      };
    });
    const paint = readPresetStyles(read);
    expect(paint.defaultLookLight.map(({ fill }) => fill)).toEqual(['rgb(27, 161, 56)', 'rgb(219, 125, 10)', 'rgb(244, 64, 52)']);
    expect(paint.defaultLookDark.map(({ fill }) => fill)).toEqual(['rgb(54, 195, 79)', 'rgb(255, 207, 94)', 'rgb(255, 82, 66)']);
    expect(paint.defaultLookLight.map(({ ink }) => ink)).toEqual(Array(3).fill('oklch(0.145 0 0)'));
    expect(paint.defaultLookDark.map(({ ink }) => ink)).toEqual(Array(3).fill('oklch(0.145 0 0)'));
    for (const look of [paint.defaultLookLight, paint.defaultLookDark]) {
      for (const { halos } of look) {
        expect(halos[0]).not.toBe('rgba(0, 0, 0, 0)');
        expect(halos[1]).toBe(halos[0]);
      }
    }
    for (const [name, value] of Object.entries({
      '--s400-rgb': '12, 34, 56', '--w500-rgb': '23, 45, 67', '--e500-rgb': '34, 56, 78', '--fn-fg-on-dark': '#abcdef',
    })) wrapper.style.setProperty(name, value);
    const hosted = readPresetStyles(read);
    expect(hosted.defaultLookLight).toEqual(hosted.designLanguageLight);
    expect(hosted.defaultLookDark).toEqual(hosted.designLanguageDark);
  },
};
