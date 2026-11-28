import type { Meta, StoryObj } from '@storybook/react';
import React, { useState } from 'react';
import { expect, waitFor } from 'storybook/test';
import { userEvent } from 'vitest/browser';

import { DatePicker as FrozenDatePicker } from './_DatePicker.mui-reference';
import { DatePicker } from './DatePicker';

/**
 * Sequential key presses in the DatePicker's date sections, own vs the frozen .472 wrapper (MUI X 9.17), real
 * Chromium keyboard (V2 final4 cell `reject13`). Where the browser puts a typed character depends on whether the
 * section text is still selected after the previous key; a key that leaves the date unchanged must not drop that
 * selection. After every key: field value, focused section, selected text.
 */
const meta = { title: 'Vanguard/DatePicker/Section Typing Parity' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const FILLED = Date.UTC(2026, 0, 15);
let showImpl: ((impl: 'frozen' | 'own' | null) => void) | null = null;
let fixtureValue: number | undefined = FILLED;
let calls: string[] = [];
let mounts = 0;

const Host = () => {
  const [impl, setImpl] = useState<'frozen' | 'own' | null>(null);
  const [value, setValue] = useState<number | undefined>(undefined);
  const [mount, setMount] = useState(0);
  showImpl = (next) => {
    setValue(fixtureValue);
    mounts += 1;
    setMount(mounts);
    setImpl(next);
  };
  const Impl = impl === 'frozen' ? FrozenDatePicker : DatePicker;
  return (
    <div style={{ padding: 24 }}>
      {impl ? (
        <Impl
          // A fresh mount per observation; without a fixture value the picker gets no `value` prop at all.
          key={`${impl}-${mount}`}
          {...(value === undefined ? {} : { value })}
          locale="en"
          label="Date"
          onChange={(next) => {
            calls.push(
              typeof next === 'number' && !Number.isNaN(next)
                ? new Date(next).toISOString().slice(0, 10)
                : String(next),
            );
            if (typeof next === 'number' && !Number.isNaN(next)) setValue(next);
          }}
        />
      ) : null}
    </div>
  );
};

const observe = async (canvas: HTMLElement, impl: 'frozen' | 'own', section: string, keys: string[]) => {
  showImpl?.(impl);
  const group = await waitFor(() => {
    const element = canvas.querySelector<HTMLElement>('[role="group"]');
    if (!element) throw new Error('field not mounted');
    return element;
  });
  const spin = (name: string) => group.querySelector<HTMLElement>(`[role="spinbutton"][aria-label="${name}"]`)!;
  const sectionsText = () => [...group.querySelectorAll('[role="spinbutton"]')].map((s) => s.textContent).join('|');
  spin(section).focus();
  await new Promise((r) => setTimeout(r, 50));
  calls = [];
  // The start state, so an "empty" fixture is visibly empty.
  const steps: unknown[] = [{ start: sectionsText() }];
  for (const key of keys) {
    await userEvent.keyboard(key);
    await new Promise((r) => setTimeout(r, 50));
    // The onChange call sequence of this key press (count and payloads), not only the last value.
    steps.push({
      key,
      focused: (document.activeElement as HTMLElement | null)?.getAttribute('aria-label') ?? null,
      selected: window.getSelection()?.toString() ?? '',
      sections: sectionsText(),
      onChange: calls,
    });
    calls = [];
  }
  (document.activeElement as HTMLElement | null)?.blur();
  showImpl?.(null);
  await waitFor(() => expect(canvas.querySelector('[role="group"]')).toBeNull());
  return steps;
};

// `start`: null = no value (an explicit `undefined` would take the default).
const parity = (section: string, keys: string[], start: number | null = FILLED): Story => ({
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    fixtureValue = start ?? undefined;
    const frozen = await observe(canvasElement, 'frozen', section, keys);
    const own = await observe(canvasElement, 'own', section, keys);
    await expect({ section, keys, own }).toEqual({ section, keys, own: frozen });
  },
});

// V2's list (filled 15.01.2026)
export const MonthOneThree = parity('Month', ['1', '3']);
export const MonthZeroZero = parity('Month', ['0', '0']);
export const MonthOneTwo = parity('Month', ['1', '2']);
export const DayZeroZero = parity('Day', ['0', '0']);
export const DayThreeFive = parity('Day', ['3', '5']);
export const DayThreeOne = parity('Day', ['3', '1']);
export const YearTwoZeroTwoSeven = parity('Year', ['2', '0', '2', '7']);
export const EmptyMonthOneThree = parity('Month', ['1', '3'], null);
// Keys that leave the value unchanged: re-typing the digits already shown.
export const DayRetypeOneFive = parity('Day', ['1', '5']);
export const MonthRetypeZeroOne = parity('Month', ['0', '1']);
export const YearRetypeTwoZeroTwoSix = parity('Year', ['2', '0', '2', '6']);
// Watchdog: the first digit leaves the shown value unchanged, for Day, Month and Year (01.01.2026, 03.03.2026).
const JAN_FIRST = Date.UTC(2026, 0, 1);
const MARCH_THIRD = Date.UTC(2026, 2, 3);
export const FirstDayOneFive = parity('Day', ['1', '5'], JAN_FIRST);
export const FirstDayZeroOneTwo = parity('Day', ['0', '1', '2'], JAN_FIRST);
export const ThirdDayThreeOne = parity('Day', ['3', '1'], MARCH_THIRD);
export const JanuaryMonthOneZero = parity('Month', ['1', '0'], JAN_FIRST);
export const JanuaryMonthOneOne = parity('Month', ['1', '1'], JAN_FIRST);
export const YearRetypeThenOneMore = parity('Year', ['2', '0', '2', '6', '7']);
