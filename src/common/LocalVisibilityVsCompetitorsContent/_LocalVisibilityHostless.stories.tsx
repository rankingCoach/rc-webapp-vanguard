import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, fn } from 'storybook/test';

import { LocalVisibilityVsCompetitorsContent } from './LocalVisibilityVsCompetitorsContent';
import styles from './LocalVisibilityVsCompetitorsContent.module.scss';

const meta = {
  title: 'Vanguard/LocalVisibilityVsCompetitorsContent/Hostless',
  component: LocalVisibilityVsCompetitorsContent,
  args: { result: { kind: 'unranked', message: 'Not ranked yet.', suggestion: '' }, onViewInsights: fn() },
} satisfies Meta<typeof LocalVisibilityVsCompetitorsContent>;
export default meta;
type Story = StoryObj<typeof meta>;

export const RankPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      {[3, 1].map((rank) => (
        <div key={rank} data-rank={rank}>
          <LocalVisibilityVsCompetitorsContent
            result={{ kind: 'ranked', rank, city: 'Rotterdam', message: '<span id="rank_badge">%rank_number%</span> near %city_name%.' }}
            onViewInsights={fn()}
          />
        </div>
      ))}
    </>
  ),
  play: ({ canvasElement }) => {
    const ordinary = canvasElement.querySelector('[data-rank="3"] #rank_badge')!;
    const golden = canvasElement.querySelector('[data-rank="1"] #rank_badge')!;
    const divider = canvasElement.querySelector(`.${styles.hr}`)!;
    const painted = (color: string) => color !== 'rgba(0, 0, 0, 0)';
    const colors = readPresetStyles(() => [
      getComputedStyle(divider).backgroundColor,
      getComputedStyle(ordinary, '::after').backgroundColor,
      getComputedStyle(ordinary, '::after').borderTopColor,
      getComputedStyle(ordinary, '::before').backgroundColor,
      getComputedStyle(golden, '::after').backgroundColor,
      getComputedStyle(golden, '::after').borderTopColor,
      getComputedStyle(golden, '::before').backgroundColor,
    ]);
    expect.soft(colors.defaultLookLight.every(painted)).toBe(true);
    expect(colors.defaultLookDark.every(painted)).toBe(true);
  },
};
