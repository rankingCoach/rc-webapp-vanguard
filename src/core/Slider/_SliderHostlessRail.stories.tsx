import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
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
    // The empty attribute keeps the classic slider, which has no rail colour without a host theme.
    expect(styles.designLanguageLight).toEqual({
      rail: ['8px', 'rgba(0, 0, 0, 0)'],
      tick: 'rgb(25, 118, 210)',
      tickText: 'rgba(0, 0, 0, 0.6)',
      valueInk: 'rgb(25, 118, 210)',
    });
    expect(styles.designLanguageDark).toEqual(styles.designLanguageLight);
    expect(styles.defaultLookLight).toEqual({
      rail: ['6px', 'oklch(0.97 0 0)'],
      tick: 'oklch(0.556 0 0)',
      tickText: 'oklch(0.556 0 0)',
      valueInk: 'oklch(0.145 0 0)',
    });
    expect(styles.defaultLookDark).toEqual({
      rail: ['6px', 'oklch(0.269 0 0)'],
      tick: 'oklch(0.708 0 0)',
      tickText: 'oklch(0.708 0 0)',
      valueInk: 'oklch(0.985 0 0)',
    });
    const weights = readPresetStyles(() => getComputedStyle(markLabel).fontWeight);
    expect(weights.defaultLookLight).toBe('500');
    expect(weights.defaultLookDark).toBe('500');
  },
};

export const ThumbHoverRing: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div style={{ width: 250 }}>
      <div data-testid="single"><Slider value={40} min={0} max={100} /></div>
      <div data-testid="range"><Slider value={[25, 75]} min={0} max={100} /></div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const thumbs = (name: string) => [...canvas.getByTestId(name).querySelectorAll<HTMLElement>('[data-slot=slider-thumb]')];
    const [single] = thumbs('single');
    const [first, second] = thumbs('range');
    for (const thumb of [single, first, second]) thumb.style.transition = 'none';
    const readShadows = () => readPresetStyles(() =>
      [single, first, second].map((thumb) => getComputedStyle(thumb).boxShadow),
    );
    const resting = readShadows();
    await userEvent.hover(single);
    expect(single.matches(':hover')).toBe(true);
    const singleHover = readShadows();
    await userEvent.hover(second);
    expect(second.matches(':hover')).toBe(true);
    expect(first.matches(':hover')).toBe(false);
    const rangeHover = readShadows();
    for (const [scheme, color] of [
      ['defaultLookLight', 'oklch(0.708 0 0 / 0.5)'],
      ['defaultLookDark', 'oklch(0.556 0 0 / 0.5)'],
    ] as const) {
      const ring = color + ' 0px 0px 0px 4px';
      expect.soft(singleHover[scheme]).toEqual([ring, ...resting[scheme].slice(1)]);
      expect.soft(rangeHover[scheme]).toEqual([...resting[scheme].slice(0, 2), ring]);
    }
    expect(singleHover.designLanguageLight).toEqual(resting.designLanguageLight);
    expect(rangeHover.designLanguageDark).toEqual(resting.designLanguageDark);
  },
};

export const CompactDefaultFootprint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div style={{ width: 250 }}>
      <div data-testid="regular"><Slider value={40} min={0} max={100} /></div>
      <div data-testid="small"><Slider value={40} min={0} max={100} size="small" /></div>
    </div>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const regular = canvas.getByTestId('regular');
    const small = canvas.getByTestId('small');
    for (const part of canvasElement.querySelectorAll<HTMLElement>('[data-slot^=slider-]')) {
      part.style.transition = 'none';
    }
    const read = (scope: HTMLElement) => {
      const root = scope.querySelector<HTMLElement>('[data-slot=slider]')!;
      const rail = root.querySelector('[data-slot=slider-rail]')!.getBoundingClientRect();
      const thumb = root.querySelector('[data-slot=slider-thumb]')!.getBoundingClientRect();
      const box = root.getBoundingClientRect();
      return {
        root: box.height,
        container: root.closest('.vng-slider-container')!.getBoundingClientRect().height,
        rail: rail.height,
        thumb: thumb.height,
        railCenter: rail.y + rail.height / 2 - box.y,
        thumbCenter: thumb.y + thumb.height / 2 - box.y,
      };
    };
    const observed = readPresetStyles(() => read(regular));
    const compact = { root: 24, container: 24, rail: 6, thumb: 16, railCenter: 12, thumbCenter: 12 };
    expect(observed.designLanguageLight.root).toBe(32);
    expect(observed.designLanguageDark.root).toBe(32);
    expect.soft(observed.defaultLookLight).toEqual(compact);
    expect.soft(observed.defaultLookDark).toEqual(compact);
    expect(readPresetStyles(() => read(small)).defaultLookLight).toEqual(compact);

    regular.style.setProperty('--vgk-slider-root-height', '32px');
    try {
      expect(readPresetStyles(() => read(regular)).defaultLookLight).toEqual({
        ...compact, root: 32, container: 32, railCenter: 16, thumbCenter: 16,
      });
    } finally {
      regular.style.removeProperty('--vgk-slider-root-height');
    }
  },
};
