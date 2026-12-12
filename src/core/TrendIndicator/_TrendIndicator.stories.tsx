import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { SbDecorator } from '@test-utils/get-storybook-decorator';

import { TrendDelta, TrendIndicator } from './TrendIndicator';
import { Story } from './stories/_TrendIndicator.default';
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
