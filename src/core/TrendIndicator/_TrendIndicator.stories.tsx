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
    document.body.setAttribute('data-design-language', 'shadcn');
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
      <span data-testid="roles" style={{ color: 'var(--dl-ok-fg)', borderColor: 'var(--dl-err-fg)', fontFamily: 'var(--dl-font-sans)' }} />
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
    const { shadcnLight, shadcnDark } = readPresetStyles(read);
    for (const style of [...shadcnLight, ...shadcnDark]) {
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
    ink: 'var(--dl-ok-fg)',
    host: '--s400',
  },
  {
    id: 'inverse',
    args: { current: testValues.worsenedCurrent, previous: testValues.worsenedPrevious, higherIsBetter: false },
    ink: 'var(--dl-ok-fg)',
    host: '--s400',
  },
  { id: 'worsened', args: { current: 1, previous: 2 }, ink: 'var(--dl-err-fg)', host: '--e400' },
  { id: 'stable', args: { current: 1, previous: 1 }, ink: 'var(--dl-fg-muted)', host: '--n400' },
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
    expect({ light: actual.shadcnLight, dark: actual.shadcnDark }).toEqual({
      light: expected.shadcnLight,
      dark: expected.shadcnDark,
    });

    for (const { row, host, path } of samples) {
      row.style.setProperty(host, 'rgb(100, 145, 190)');
      expect(getComputedStyle(path).fill).toBe('rgb(100, 145, 190)');
      row.style.removeProperty(host);
    }
  },
};
