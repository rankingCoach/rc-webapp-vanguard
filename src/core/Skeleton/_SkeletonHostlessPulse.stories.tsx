import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
import { Skeleton } from './Skeleton';

const meta = { title: 'Vanguard/Skeleton/Hostless pulse', component: Skeleton } satisfies Meta<typeof Skeleton>;
export default meta;
type Story = StoryObj<typeof Skeleton>;

export const PulseAndOptOut: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Skeleton testId="pulse" width={160} height={24} />
      <Skeleton testId="static" width={160} height={24} noAnimation />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const pulse = canvas.getByTestId('pulse');
    const still = canvas.getByTestId('static');
    const shimmer = pulse.querySelector('[data-slot="skeleton-shimmer"]')!;
    expect(getComputedStyle(pulse).getPropertyValue('--fn-bg-hov-n-gl').trim()).toBe('');
    const styles = readPresetStyles(() => ({
      pulse: getComputedStyle(pulse).animationName,
      still: getComputedStyle(still).animationName,
    }));
    expect(styles.designLanguageLight).toEqual({ pulse: 'none', still: 'none' });
    expect(styles.designLanguageDark).toEqual({ pulse: 'none', still: 'none' });
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      if (motion) expect(styles[scheme].pulse).toBe('none');
      else expect(styles[scheme].pulse).toContain('vanguard-skeleton-pulse');
      expect(styles[scheme].still).toBe('none');
    }

    const previousLook = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    try {
      await waitFor(() => {
        expect(getComputedStyle(shimmer).backgroundImage).toBe('none');
        expect(getComputedStyle(shimmer).transform).toBe('none');
      });
    } finally {
      if (previousLook === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previousLook);
    }
  },
};

/** Without a theme the fill is the look's own: the knob sweep reads it here, on a still skeleton that no look animates. */
export const StaticFill: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => <Skeleton testId="static" width={160} height={24} noAnimation />,
  play: async ({ canvasElement }) => {
    const still = within(canvasElement).getByTestId('static');
    const shimmer = still.querySelector('[data-slot="skeleton-shimmer"]')!;
    const fills = readPresetStyles(() => [still, shimmer].map((part) => getComputedStyle(part).backgroundColor));
    expect(fills.designLanguageLight).toEqual(['rgb(185, 197, 216)', 'rgb(185, 197, 216)']);
    expect(fills.designLanguageDark).toEqual(['rgb(24, 33, 47)', 'rgb(24, 33, 47)']);
  },
};
