import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
import { SbDecorator } from '@test-utils/get-storybook-decorator';

import { TrendDelta, TrendIndicator } from './TrendIndicator';
import { type Story, testValues } from './stories/_TrendIndicator.default';
import { Default as _Default } from './stories/Default.story';
import { InverseMetric as _InverseMetric } from './stories/InverseMetric.story';
import { Delta as _Delta } from './stories/Delta.story';

export const Default: Story = { ..._Default };
export const InverseMetric: Story = { ..._InverseMetric };
export const Delta = { ..._Delta };

export default {
  ...SbDecorator({
    title: 'vanguard/TrendIndicator',
    component: TrendIndicator,
  }),
};

export const DeltaPaint: Story = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      if (previousLook === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previousLook);
      restoreTheme();
    };
  },
  render: () => (
    <>
      <TrendDelta current={2} previous={1} format={() => 'Improved'} />
      <TrendDelta current={1} previous={2} format={() => 'Worsened'} />
      <TrendDelta current={1} previous={2} higherIsBetter={false} format={() => 'Inverse improvement'} />
      <span data-testid="roles" style={{ color: 'var(--vgk-role-ok-fg)', borderColor: 'var(--vgk-role-err-fg)', fontFamily: 'var(--vgk-role-font-sans)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const values = ['Improved', 'Worsened', 'Inverse improvement'].map((label) => canvas.getByText(label));
    const read = () => {
      const expected = getComputedStyle(canvas.getByTestId('roles'));
      return values.map((value, index) => {
        const actual = getComputedStyle(value);
        return {
          ink: actual.color,
          expectedInk: index === 1 ? expected.borderTopColor : expected.color,
          font: actual.fontFamily,
          expectedFont: expected.fontFamily,
          size: actual.fontSize,
        };
      });
    };
    const { defaultLookLight, defaultLookDark } = readPresetStyles(read);
    for (const style of [...defaultLookLight, ...defaultLookDark]) {
      expect.soft(style.ink).toBe(style.expectedInk);
      expect.soft(style.font).toBe(style.expectedFont);
      expect.soft(style.size).toBe('12px');
    }
  },
};

const indicators = [
  {
    id: 'improved',
    args: { current: testValues.improvedCurrent, previous: testValues.improvedPrevious },
    ink: 'var(--vgk-role-ok-fg)',
    host: '--s400',
  },
  {
    id: 'inverse',
    args: { current: testValues.worsenedCurrent, previous: testValues.worsenedPrevious, higherIsBetter: false },
    ink: 'var(--vgk-role-ok-fg)',
    host: '--s400',
  },
  { id: 'worsened', args: { current: 1, previous: 2 }, ink: 'var(--vgk-role-err-fg)', host: '--e400' },
  { id: 'stable', args: { current: 1, previous: 1 }, ink: 'var(--vgk-role-fg-muted)', host: '--n400' },
];

export const IndicatorPaint: Story = {
  beforeEach: DeltaPaint.beforeEach,
  render: () => (
    <>
      {indicators.map(({ id, args, ink }) => (
        <div key={id} data-testid={id}>
          <TrendIndicator {...args} />
          <span data-testid="ink" style={{ color: ink }} />
        </div>
      ))}
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const samples = await Promise.all(indicators.map(async ({ id, host }) => {
      const row = canvas.getByTestId(id);
      const path = await waitFor(() => {
        const path = row.querySelector('[data-slot="icon"] svg path');
        expect(path).not.toBeNull();
        return path!;
      });
      return { id, row, path, host, reference: within(row).getByTestId('ink') };
    }));
    const actual = readPresetStyles(() => Object.fromEntries(samples.map(({ id, path }) => [id, getComputedStyle(path).fill])));
    const expected = readPresetStyles(() => Object.fromEntries(samples.map(({ id, reference }) => [id, getComputedStyle(reference).color])));
    expect({ light: actual.defaultLookLight, dark: actual.defaultLookDark }).toEqual({
      light: expected.defaultLookLight,
      dark: expected.defaultLookDark,
    });

    for (const { row, host, path } of samples) {
      row.style.setProperty(host, 'rgb(100, 145, 190)');
      expect(getComputedStyle(path).fill).toBe('rgb(100, 145, 190)');
      row.style.removeProperty(host);
    }
  },
};

export const OutlineDeltaChip: Story = {
  beforeEach: DeltaPaint.beforeEach,
  render: () => (
    <>
      <TrendDelta current={2} previous={1} format={() => '+12.5%'} />
      <TrendDelta current={1} previous={2} format={() => '–12.5%'} />
      <TrendDelta current={2} previous={1} showValue={false} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const chips = [...canvasElement.querySelectorAll<HTMLElement>('[data-slot=trend-delta]')];
    expect(chips).toHaveLength(3);
    await waitFor(() => expect(chips.every((chip) => chip.querySelector('svg path'))).toBe(true));
    const measure = () => chips.map((chip) => {
      const style = getComputedStyle(chip);
      const label = chip.querySelector('[data-slot=trend-delta-value]');
      return {
        height: chip.getBoundingClientRect().height,
        radius: style.borderTopLeftRadius,
        border: style.borderTopWidth,
        borderInk: style.borderTopColor,
        padding: style.padding,
        gap: style.columnGap,
        fill: style.backgroundColor,
        labelHeight: label ? getComputedStyle(label).lineHeight : null,
        glyph: chip.querySelector('svg')!.getBoundingClientRect().width,
      };
    });
    const reads = readPresetStyles(measure);
    const chipGeometry = { height: 22, radius: '999px', border: '1px', padding: '2px 8px', gap: '4px', fill: 'rgba(0, 0, 0, 0)', labelHeight: '16px', glyph: 12 };
    const bare = { height: 12, radius: '0px', border: '0px', padding: '0px', gap: '2px', fill: 'rgba(0, 0, 0, 0)', glyph: 12 };
    for (const [mode, ink] of [
      ['defaultLookLight', 'oklch(0.922 0 0)'],
      ['defaultLookDark', 'oklch(1 0 0 / 0.1)'],
    ] as const) {
      for (const chip of reads[mode].slice(0, 2)) expect.soft(chip).toMatchObject({ ...chipGeometry, borderInk: ink });
      expect.soft(reads[mode][2]).toMatchObject({ ...bare, labelHeight: null });
    }
    expect(reads.designLanguageLight[0]).toMatchObject({ ...bare, labelHeight: '12px' });
    expect(reads.designLanguageDark[0]).toMatchObject({ ...bare, labelHeight: '12px' });

    canvasElement.style.setProperty('--fn-divider-gl', '#567698');
    const hosted = readPresetStyles(measure);
    expect(hosted.defaultLookLight[0].borderInk).toBe('rgb(86, 118, 152)');
    expect(hosted.defaultLookDark[1].borderInk).toBe('rgb(86, 118, 152)');

    for (const [token, value] of [
      ['--vgk-trend-delta-border-width', '0px'],
      ['--vgk-trend-delta-radius', '0px'],
      ['--vgk-trend-delta-padding', '0px'],
      ['--vgk-trend-delta-gap', '2px'],
      ['--vgk-trend-delta-label-line-height', '1'],
    ]) canvasElement.style.setProperty(token, value);
    const restored = readPresetStyles(measure);
    expect(restored.defaultLookLight[0]).toMatchObject({ ...bare, labelHeight: '12px' });
    expect(restored.defaultLookDark[1]).toMatchObject({ ...bare, labelHeight: '12px' });
  },
};
