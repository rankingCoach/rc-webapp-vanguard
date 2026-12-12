import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import { Slider } from './Slider';

const meta = { title: 'Vanguard/Slider/Hostless rail', component: Slider } satisfies Meta<typeof Slider>;
export default meta;
type Story = StoryObj<typeof Slider>;

export const PrimaryRail: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div style={{ width: 250 }}>
      <Slider
        type="primary"
        value={40}
        min={0}
        max={100}
        marks={[{ value: 20, label: '20' }, { value: 80, label: '80' }]}
        valueLabelDisplay="on"
      />
    </div>
  ),
  play: ({ canvasElement }) => {
    const part = (slot: string) => canvasElement.querySelector<HTMLElement>(`[data-slot="slider-${slot}"]`)!;
    const rail = part('rail');
    rail.style.transition = 'none';
    const unselectedMark = canvasElement.querySelector('[data-slot="slider-mark"]:not(.MuiSlider-markActive)')!;
    const markLabel = canvasElement.querySelector('[data-slot="slider-mark-label"]:not(.MuiSlider-markLabelActive)')!;
    const value = part('value-label');
    expect(getComputedStyle(rail).getPropertyValue('--fn-bg-hov-n-gl').trim()).toBe('');
    const styles = readPresetStyles(() => {
      const css = getComputedStyle(rail);
      return {
        rail: [css.height, css.backgroundColor],
        tick: getComputedStyle(unselectedMark).backgroundColor,
        tickText: getComputedStyle(markLabel).color,
        valueInk: getComputedStyle(value).color,
      };
    });
    expect(styles.designLanguageLight).toEqual({
      rail: ['6px', 'rgb(230, 234, 240)'],
      tick: 'rgb(25, 118, 210)',
      tickText: 'rgba(0, 0, 0, 0.6)',
      valueInk: 'rgb(25, 118, 210)',
    });
    expect(styles.designLanguageDark).toEqual({
      ...styles.designLanguageLight,
      rail: ['6px', 'rgb(38, 51, 73)'],
    });
    expect(styles.shadcnLight).toEqual({
      rail: ['6px', 'oklch(0.97 0 0)'],
      tick: 'oklch(0.556 0 0)',
      tickText: 'oklch(0.556 0 0)',
      valueInk: 'oklch(0.145 0 0)',
    });
    expect(styles.shadcnDark).toEqual({
      rail: ['6px', 'oklch(0.269 0 0)'],
      tick: 'oklch(0.708 0 0)',
      tickText: 'oklch(0.708 0 0)',
      valueInk: 'oklch(0.985 0 0)',
    });
    const weights = readPresetStyles(() => getComputedStyle(markLabel).fontWeight);
    expect(weights.shadcnLight).toBe('500');
    expect(weights.shadcnDark).toBe('500');
  },
};
