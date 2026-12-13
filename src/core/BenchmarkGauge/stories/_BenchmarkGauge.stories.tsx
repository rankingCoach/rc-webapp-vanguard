import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { userEvent as browserInput } from '@test-utils/storybook-browser-events';
import { expect, within } from 'storybook/test';
import styles from '../BenchmarkGauge.module.scss';
import pinStyles from '../BenchmarkGaugeMarker/BenchmarkGaugePin/BenchmarkGaugePin.module.scss';
import { LegendWithCoreGrowEffect } from './LegendWithCoreGrowEffect.story';
import { SbDecorator } from '@test-utils/get-storybook-decorator';

import { BenchmarkGauge } from '../BenchmarkGauge';
import { defaultProps, Story } from './_BenchmarkGauge.default';
import { EdgePins } from './EdgePins.story';
import { HorizontalDefault } from './HorizontalDefault.story';
import { InvalidRangeGuard } from './InvalidRangeGuard.story';
import { NoMarkers } from './NoMarkers.story';
import { OverlappingMarkers } from './OverlappingMarkers.story';
import { VerticalDefault } from './VerticalDefault.story';

export const Horizontal: Story = { ...HorizontalDefault };
export const Vertical: Story = { ...VerticalDefault };
export const Overlapping: Story = { ...OverlappingMarkers };
export const Edges: Story = { ...EdgePins };
export const InvalidRange: Story = { ...InvalidRangeGuard };
export const NoMarkersH: Story = { ...NoMarkers };

export default {
  ...SbDecorator({
    title: 'vanguard/BenchmarkGauge',
    component: BenchmarkGauge,
  }),
};

export const HostlessPinPaint: Story = {
  ...LegendWithCoreGrowEffect,
  name: 'Hostless pin paint',
  args: { ...defaultProps, ...LegendWithCoreGrowEffect.args, showLabels: true, startLabel: 'Min', endLabel: 'Max' },
  beforeEach: withoutStorybookTheme,
  play: async ({ canvasElement }) => {
    const legend = within(canvasElement).getByText('Marker A');
    await browserInput.hover(legend);
    const grown = canvasElement.querySelector<HTMLElement>(`.${pinStyles.defaultPinGrown}`)!;
    const regular = canvasElement.querySelector<HTMLElement>(`.${pinStyles.defaultPin}:not(.${pinStyles.defaultPinGrown})`)!;
    grown.style.transition = 'none';
    regular.style.transition = 'none';
    const label = canvasElement.querySelector(`.${styles.label}`)!;
    const legendItem = legend.closest('[data-slot="benchmark-gauge-legend-item"]')!;
    const paints = readPresetStyles(() => ({
      grown: getComputedStyle(grown).borderTopWidth,
      regular: getComputedStyle(regular).borderTopWidth,
      label: getComputedStyle(label).backgroundColor,
      labelInk: getComputedStyle(label).color,
      legendFill: getComputedStyle(legendItem).backgroundColor,
    }));
    expect(paints.defaultLookLight.legendFill).toBe('oklch(1 0 0)');
    expect(paints.defaultLookDark.legendFill).toBe('oklch(0.205 0 0)');
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      expect(paints[scheme].grown).not.toBe('0px');
      expect(paints[scheme].regular).not.toBe('0px');
      expect(paints[scheme].label).not.toBe('rgba(0, 0, 0, 0)');
      expect(paints[scheme].labelInk).not.toBe('rgb(0, 0, 0)');
    }
  },
};
