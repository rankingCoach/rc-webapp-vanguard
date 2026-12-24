import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
import { BarChart } from './BarChart';

const meta = { title: 'Vanguard/BarChart/Hostless status colours', component: BarChart } satisfies Meta<typeof BarChart>;
export default meta;
type Story = StoryObj<typeof BarChart>;

const semantic = ['var(--s400)', '--a2900', 'var(--e500)'];
const semanticChart = (scheme: 'light' | 'dark', branded = false): Story => ({
  globals: { theme: scheme },
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const { body, documentElement } = document;
    const previousLook = body.getAttribute('data-design-language');
    const previousScheme = documentElement.getAttribute('data-color-scheme');
    const previousColorScheme = documentElement.style.colorScheme;
    const previousBrand = body.style.getPropertyValue('--e500');
    const brandPriority = body.style.getPropertyPriority('--e500');
    body.setAttribute('data-design-language', 'default');
    documentElement.setAttribute('data-color-scheme', scheme);
    documentElement.style.colorScheme = scheme;
    if (branded) body.style.setProperty('--e500', '#9c325f');
    return () => {
      if (previousLook === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previousLook);
      if (previousScheme === null) documentElement.removeAttribute('data-color-scheme');
      else documentElement.setAttribute('data-color-scheme', previousScheme);
      documentElement.style.colorScheme = previousColorScheme;
      if (previousBrand) body.style.setProperty('--e500', previousBrand, brandPriority);
      else body.style.removeProperty('--e500');
      restoreTheme();
    };
  },
  render: () => (
    <div style={{ width: 540 }}>
      <BarChart
        testId="reviews"
        series={[{ name: 'Reviews', data: [25, 50, 75] }]}
        categories={['Good', 'Neutral', 'Bad']}
        colors={semantic}
        showLegend
        showBigLegend={false}
        customLegendItems={['Good', 'Neutral', 'Bad']}
        legendFillColors={semantic}
      />
      <span data-testid="good-ink" style={{ color: 'var(--vgk-role-ok-fg)' }} />
      <span data-testid="neutral-ink" style={{ color: 'var(--vgk-role-warn-fg)' }} />
      <span data-testid="bad-ink" style={{ color: branded ? 'var(--e500)' : 'var(--vgk-role-err-fg)' }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const chart = view.getByTestId('reviews');
    expect(getComputedStyle(chart).getPropertyValue('--s400').trim()).toBe('');
    expect(getComputedStyle(chart).getPropertyValue('--a2900').trim()).toBe('');
    const context = document.createElement('canvas').getContext('2d')!;
    const expectedChannels = ['good', 'neutral', 'bad'].map((name) => {
      context.fillStyle = getComputedStyle(view.getByTestId(`${name}-ink`)).color;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).join(', ');
    });
    expect(new Set(expectedChannels).size).toBe(3);
    await waitFor(() => {
      const bars = [...chart.querySelectorAll('.apexcharts-bar-area')].slice(0, 3);
      const markers = [...chart.querySelectorAll('.apexcharts-legend-marker')];
      expect(bars.map((bar) => getComputedStyle(bar).fill)).toEqual(expectedChannels.map((rgb) => `rgba(${rgb}, 0.85)`));
      expect(markers.map((marker) => getComputedStyle(marker).backgroundColor)).toEqual(expectedChannels.map((rgb) => `rgb(${rgb})`));
    });
  },
});

export const StatusColoursLight = semanticChart('light');
export const StatusColoursDark = semanticChart('dark');
export const ResellerStatusColour = semanticChart('dark', true);

export const TooltipUsesOneSurface: Story = {
  ...semanticChart('light'),
  play: async ({ canvasElement }) => {
    const chart = within(canvasElement).getByTestId('reviews');
    await waitFor(async () => {
      const bar = chart.querySelector('.apexcharts-bar-area');
      expect(bar).not.toBeNull();
      await userEvent.hover(bar!, { timeout: 1000 });
    }, { timeout: 6000 });
    const wrapper = await waitFor(() => {
      const element = chart.querySelector('.apexcharts-tooltip.apexcharts-active');
      expect(element?.querySelector('.tooltip')).toBeTruthy();
      return element!;
    });
    const paint = readPresetStyles(() => {
      const shell = getComputedStyle(wrapper);
      return {
        shell: shell.backgroundColor,
        border: shell.borderTopWidth,
        shadow: shell.boxShadow,
        card: getComputedStyle(wrapper.querySelector('.tooltip')!).backgroundColor,
      };
    });
    const transparentShell = { shell: 'rgba(0, 0, 0, 0)', border: '0px', shadow: 'none' };
    expect([paint.defaultLookLight, paint.defaultLookDark]).toEqual([
      { ...transparentShell, card: 'oklch(0.145 0 0)' },
      { ...transparentShell, card: 'oklch(0.985 0 0)' },
    ]);
  },
};
