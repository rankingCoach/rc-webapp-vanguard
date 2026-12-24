import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { expect } from 'storybook/test';

import { ListLoader } from './ListLoader';

const meta = { title: 'Vanguard/ListLoader/Hostless', component: ListLoader } satisfies Meta<typeof ListLoader>;
export default meta;
type Story = StoryObj<typeof meta>;

export const LoaderPaint: Story = {
  args: { loadersCount: 1 },
  beforeEach: withoutStorybookTheme,
  render: ({ loadersCount }) => (
    <>
      <ListLoader loadersCount={loadersCount} />
      <div data-testid="roles" style={{ backgroundColor: 'var(--vgk-role-surface)', borderColor: 'var(--vgk-role-line)', color: 'var(--vgk-ground-skeleton-fill)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const panel = canvasElement.querySelector('[data-slot="list-loader-animation"]')!;
    const avatar = canvasElement.querySelector<HTMLElement>('[data-slot="list-loader-avatar"]')!;
    const bar = canvasElement.querySelector<HTMLElement>('[data-slot="list-loader-line"]')!;
    const colors = canvasElement.querySelector('[data-testid="roles"]')!;
    // Measure the base fill independently of the pulse animation's current frame.
    avatar.style.animation = 'none';
    bar.style.animation = 'none';
    const styles = readPresetStyles(() => {
      const roles = getComputedStyle(colors);
      return {
        panel: getComputedStyle(panel).backgroundColor === roles.backgroundColor,
        border: getComputedStyle(panel).borderColor === roles.borderColor,
        avatar: getComputedStyle(avatar).backgroundColor === roles.color,
        line: getComputedStyle(bar).backgroundColor === roles.color,
      };
    });
    const wanted = { panel: true, border: true, avatar: true, line: true };
    expect.soft(styles.defaultLookLight).toEqual(wanted);
    expect(styles.defaultLookDark).toEqual(wanted);
  },
};

export const RuntimePulseEndPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => {
    const pulse = {
      '--loader-animation': 'animate',
      animation: 'var(--loader-animation) 1s linear both paused',
      backgroundColor: '#112233',
      width: 40,
      height: 6,
    } as CSSProperties;
    return (
      <>
        <ListLoader loadersCount={1} />
        <div data-testid="runtime-pulse" style={pulse} />
        <div data-testid="branded-pulse" style={{ ...pulse, '--fn-bg-var': '#123456' } as CSSProperties} />
      </>
    );
  },
  play: ({ canvasElement }) => {
    const runtime = canvasElement.querySelector<HTMLElement>('[data-testid="runtime-pulse"]')!;
    const branded = canvasElement.querySelector<HTMLElement>('[data-testid="branded-pulse"]')!;
    const endColor = (line: HTMLElement) => {
      const [animation] = line.getAnimations();
      expect(animation).toBeDefined();
      animation.currentTime = 1000;
      return getComputedStyle(line).backgroundColor;
    };
    const measure = () => [endColor(runtime), endColor(branded)];
    const previousLook = document.body.getAttribute('data-design-language');
    let classic: string[];
    try {
      document.body.removeAttribute('data-design-language');
      classic = measure();
    } finally {
      if (previousLook !== null) document.body.setAttribute('data-design-language', previousLook);
    }
    const presets = readPresetStyles(measure);
    const unchanged = ['rgba(0, 0, 0, 0)', 'rgb(18, 52, 86)'];
    expect({ classic, ...presets }).toEqual({
      classic: unchanged,
      designLanguageLight: unchanged,
      designLanguageDark: unchanged,
      defaultLookLight: ['oklch(0.97 0 0)', 'rgb(18, 52, 86)'],
      defaultLookDark: ['oklch(0.269 0 0)', 'rgb(18, 52, 86)'],
    });
  },
};
