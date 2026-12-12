import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { userEvent } from '@test-utils/storybook-browser-events';
import type { StoryObj } from '@storybook/react';
import { expect, waitFor, within } from 'storybook/test';

import { DateRangePicker } from './DateRangePicker';

const meta = {
  ...SbDecorator({ title: 'DateRangePicker/Range geometry', component: DateRangePicker }),
  title: 'DateRangePicker/Range geometry',
};
export default meta;

export const LegacyRangePositions: StoryObj<typeof DateRangePicker> = {
  render: () => (
    <DateRangePicker
      testId="march-range-geometry"
      startDate={new Date(2026, 2, 10, 12)}
      endDate={new Date(2026, 2, 14, 12)}
    />
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByTestId('march-range-geometry-left-reference-container'));
    const panel = await waitFor(() => {
      const popup = document.querySelector<HTMLElement>('.date-range-picker-dropdown');
      expect(popup?.querySelector('.rdrInRange')).toBeTruthy();
      return popup!;
    });

    const painted = [...panel.querySelectorAll<HTMLElement>('.rdrDay:not(.rdrDayPassive)')]
      .flatMap(cell => {
        const tint = cell.querySelector<HTMLElement>(':scope > :is(.rdrStartEdge, .rdrInRange, .rdrEndEdge)');
        const date = Number(cell.querySelector('.rdr-day-number-rc-btn')?.textContent);
        return tint ? [{ date, cell, tint }] : [];
      });
    expect(painted.map(({ date }) => date)).toEqual([10, 11, 12, 13, 14]);

    const previousLook = document.body.getAttribute('data-design-language');
    const previousDirection = panel.getAttribute('dir');
    try {
      for (const [mode, look] of [['Classic', null], ['designLanguage', '']] as const) {
        if (look === null) document.body.removeAttribute('data-design-language');
        else document.body.setAttribute('data-design-language', look);

        for (const direction of ['ltr', 'rtl'] as const) {
          panel.dir = direction;
          const range = painted.map(({ date, cell, tint }) => ({
            date, cell: cell.getBoundingClientRect(), tint: tint.getBoundingClientRect(),
          }));
          for (const { date, cell, tint } of range) {
            const offsets = [tint.top - cell.top, cell.right - tint.right, cell.bottom - tint.bottom, tint.left - cell.left];
            expect(Math.min(...offsets), `${mode} ${direction}: March ${date} tint containment`).toBeGreaterThanOrEqual(-0.02);
          }

          for (const [index, { date, tint }] of range.slice(0, -1).entries()) {
            const next = range[index + 1].tint;
            const gap = direction === 'rtl' ? tint.left - next.right : next.left - tint.right;
            expect(gap, `${mode} ${direction}: gap after March ${date}`).toBeCloseTo(0, 1);
          }

          const cornerPairs = (element: HTMLElement) => {
            const { borderTopLeftRadius, borderBottomLeftRadius, borderTopRightRadius, borderBottomRightRadius } =
              getComputedStyle(element);
            const left = [borderTopLeftRadius, borderBottomLeftRadius];
            const right = [borderTopRightRadius, borderBottomRightRadius];
            return direction === 'rtl' ? [right, left] : [left, right];
          };
          expect(cornerPairs(painted[0].tint), `${mode} ${direction}: start tint corners`).toEqual([
            ['50%', '50%'], ['0px', '0px'],
          ]);
          expect(cornerPairs(painted[painted.length - 1].tint), `${mode} ${direction}: end tint corners`).toEqual([
            ['0px', '0px'], ['50%', '50%'],
          ]);
        }
      }
    } finally {
      if (previousLook === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previousLook);
      if (previousDirection === null) panel.removeAttribute('dir');
      else panel.setAttribute('dir', previousDirection);
    }
  },
};
