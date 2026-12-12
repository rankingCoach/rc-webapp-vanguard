import type { Meta, StoryObj } from '@storybook/react';
import React, { useCallback, useState } from 'react';
import { expect, waitFor } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';

import { DatePicker as FrozenDatePicker } from './_DatePicker.mui-reference';
import { DatePickerOwnLegacy as DatePicker } from './_date-picker-own-fixture.reference';

/**
 * Sequential key presses in the DatePicker's date sections, own vs the frozen .472 wrapper (MUI X 9.17), real
 * Chromium keyboard (V2 final4 `reject13`, final5 shape2). Where the browser puts a typed character depends on whether
 * the section text is still selected after the previous key; a key that leaves the date unchanged must not drop that
 * selection. After every key: field value, focused section, selected text, sections and the onChange call sequence.
 *
 * Every cell runs under the five consumer onChange shapes V2 measured on the shipped .472 page (consumer shape decides
 * what the picker gets back after the NaN of a pending section edit):
 *   Ss stable identity, stores every value      Si stable identity, ignores NaN
 *   Ns inline, stores every value               Ni inline, ignores NaN (GoogleAds, EventsSetup)
 *   Nn inline, null for any falsy value incl. NaN (BoostDuration)   Nu inline, undefined for any falsy value
 *   NnAsync0 / NnAsync50: Nn answered after setTimeout 0 / 50 ms (form libraries, debounced setters)
 *   NnAfterRerender: an unrelated parent re-render with the same value first, then Nn after setTimeout 0
 * Parent actions inside a key list: '@clear' (the parent sets null), '@set:YYYY-MM-DD' (the parent sets a date),
 * '@blur' (focus leaves the field), '@rerender' (an unrelated parent re-render, the same value).
 */
const meta = { title: 'Vanguard/DatePicker/Section Typing Parity' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;
type Shape = 'Ss' | 'Si' | 'Ns' | 'Ni' | 'Nn' | 'Nu' | 'NnAsync0' | 'NnAsync50' | 'NnAfterRerender';

const FILLED = Date.UTC(2026, 0, 15);
const JAN_FIRST = Date.UTC(2026, 0, 1);
const MARCH_THIRD = Date.UTC(2026, 2, 3);
let showImpl: ((impl: 'frozen' | 'own' | null) => void) | null = null;
let setExternal: ((value: number | null) => void) | null = null;
let rerenderParent: (() => void) | null = null;
let fixtureValue: number | null | undefined = FILLED;
// `EMPTY_NULL` as a start: the picker gets value={null} from the first render (a consumer with null state).
const EMPTY_NULL = -1;
let shape: Shape = 'Ni';
let calls: string[] = [];
let mounts = 0;
const record = (next: number | null | undefined) =>
  calls.push(
    typeof next === 'number' && !Number.isNaN(next) ? new Date(next).toISOString().slice(0, 10) : String(next),
  );

const Host = () => {
  const [impl, setImpl] = useState<'frozen' | 'own' | null>(null);
  const [value, setValue] = useState<number | null | undefined>(undefined);
  const [mount, setMount] = useState(0);
  const [, setTick] = useState(0);
  showImpl = (next) => {
    setValue(fixtureValue);
    mounts += 1;
    setMount(mounts);
    setImpl(next);
  };
  setExternal = setValue;
  rerenderParent = () => setTick((t) => t + 1);
  const stableStore = useCallback((next: number | null | undefined) => {
    record(next);
    setValue(next);
  }, []);
  const stableIgnore = useCallback((next: number | null | undefined) => {
    record(next);
    if (Number.isNaN(next)) return;
    setValue(next);
  }, []);
  const onChange =
    shape === 'Ss'
      ? stableStore
      : shape === 'Si'
        ? stableIgnore
        : shape === 'Ns'
          ? (next: number | null | undefined) => {
              record(next);
              setValue(next);
            }
          : shape === 'Ni'
            ? (next: number | null | undefined) => {
                record(next);
                if (Number.isNaN(next)) return;
                setValue(next);
              }
            : shape === 'Nn'
              ? (next: number | null | undefined) => {
                  record(next);
                  setValue(next ? next : null);
                }
              : shape === 'Nu'
                ? (next: number | null | undefined) => {
                    record(next);
                    setValue(next ? next : undefined);
                  }
                : (next: number | null | undefined) => {
                    record(next);
                    if (shape === 'NnAfterRerender') setTick((t) => t + 1);
                    setTimeout(() => setValue(next ? next : null), shape === 'NnAsync50' ? 50 : 0);
                  };
  const Impl = impl === 'frozen' ? FrozenDatePicker : DatePicker;
  return (
    <div style={{ padding: 24 }}>
      {impl ? (
        <Impl
          // A fresh mount per observation; without a fixture value the picker gets no `value` prop at all.
          key={`${impl}-${mount}`}
          {...(value === undefined ? {} : { value: value as number })}
          locale="en"
          label="Date"
          onChange={onChange}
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
    if (key === '@clear') setExternal?.(null);
    else if (key === '@blur') (document.activeElement as HTMLElement | null)?.blur();
    else if (key === '@rerender') rerenderParent?.();
    else if (key.startsWith('@set:')) setExternal?.(Date.parse(`${key.slice(5)}T00:00:00Z`));
    else await userEvent.keyboard(key);
    await new Promise((r) => setTimeout(r, 120));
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
const parity = (section: string, keys: string[], start: number | null, consumer: Shape): Story => ({
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    fixtureValue = start === EMPTY_NULL ? null : (start ?? undefined);
    shape = consumer;
    const frozen = await observe(canvasElement, 'frozen', section, keys);
    const own = await observe(canvasElement, 'own', section, keys);
    await expect({ consumer, section, keys, own }).toEqual({ consumer, section, keys, own: frozen });
  },
});

export const MonthOneThreeSs = parity('Month', ['1', '3'], FILLED, 'Ss');
export const MonthOneThreeSi = parity('Month', ['1', '3'], FILLED, 'Si');
export const MonthOneThreeNs = parity('Month', ['1', '3'], FILLED, 'Ns');
export const MonthOneThreeNi = parity('Month', ['1', '3'], FILLED, 'Ni');
export const MonthOneThreeNn = parity('Month', ['1', '3'], FILLED, 'Nn');
export const MonthOneThreeNu = parity('Month', ['1', '3'], FILLED, 'Nu');
export const MonthZeroZeroSs = parity('Month', ['0', '0'], FILLED, 'Ss');
export const MonthZeroZeroSi = parity('Month', ['0', '0'], FILLED, 'Si');
export const MonthZeroZeroNs = parity('Month', ['0', '0'], FILLED, 'Ns');
export const MonthZeroZeroNi = parity('Month', ['0', '0'], FILLED, 'Ni');
export const MonthZeroZeroNn = parity('Month', ['0', '0'], FILLED, 'Nn');
export const MonthZeroZeroNu = parity('Month', ['0', '0'], FILLED, 'Nu');
export const MonthZeroZeroNnAsync0 = parity('Month', ['0', '0'], FILLED, 'NnAsync0');
export const MonthZeroZeroNnAsync50 = parity('Month', ['0', '0'], FILLED, 'NnAsync50');
export const MonthZeroZeroNnAfterRerender = parity('Month', ['0', '0'], FILLED, 'NnAfterRerender');
export const MonthOneTwoSs = parity('Month', ['1', '2'], FILLED, 'Ss');
export const MonthOneTwoSi = parity('Month', ['1', '2'], FILLED, 'Si');
export const MonthOneTwoNs = parity('Month', ['1', '2'], FILLED, 'Ns');
export const MonthOneTwoNi = parity('Month', ['1', '2'], FILLED, 'Ni');
export const MonthOneTwoNn = parity('Month', ['1', '2'], FILLED, 'Nn');
export const MonthOneTwoNu = parity('Month', ['1', '2'], FILLED, 'Nu');
export const DayZeroZeroSs = parity('Day', ['0', '0'], FILLED, 'Ss');
export const DayZeroZeroSi = parity('Day', ['0', '0'], FILLED, 'Si');
export const DayZeroZeroNs = parity('Day', ['0', '0'], FILLED, 'Ns');
export const DayZeroZeroNi = parity('Day', ['0', '0'], FILLED, 'Ni');
export const DayZeroZeroNn = parity('Day', ['0', '0'], FILLED, 'Nn');
export const DayZeroZeroNu = parity('Day', ['0', '0'], FILLED, 'Nu');
export const DayThreeFiveSs = parity('Day', ['3', '5'], FILLED, 'Ss');
export const DayThreeFiveSi = parity('Day', ['3', '5'], FILLED, 'Si');
export const DayThreeFiveNs = parity('Day', ['3', '5'], FILLED, 'Ns');
export const DayThreeFiveNi = parity('Day', ['3', '5'], FILLED, 'Ni');
export const DayThreeFiveNn = parity('Day', ['3', '5'], FILLED, 'Nn');
export const DayThreeFiveNu = parity('Day', ['3', '5'], FILLED, 'Nu');
export const DayThreeOneSs = parity('Day', ['3', '1'], FILLED, 'Ss');
export const DayThreeOneSi = parity('Day', ['3', '1'], FILLED, 'Si');
export const DayThreeOneNs = parity('Day', ['3', '1'], FILLED, 'Ns');
export const DayThreeOneNi = parity('Day', ['3', '1'], FILLED, 'Ni');
export const DayThreeOneNn = parity('Day', ['3', '1'], FILLED, 'Nn');
export const DayThreeOneNu = parity('Day', ['3', '1'], FILLED, 'Nu');
export const YearTwoZeroTwoSevenSs = parity('Year', ['2', '0', '2', '7'], FILLED, 'Ss');
export const YearTwoZeroTwoSevenSi = parity('Year', ['2', '0', '2', '7'], FILLED, 'Si');
export const YearTwoZeroTwoSevenNs = parity('Year', ['2', '0', '2', '7'], FILLED, 'Ns');
export const YearTwoZeroTwoSevenNi = parity('Year', ['2', '0', '2', '7'], FILLED, 'Ni');
export const YearTwoZeroTwoSevenNn = parity('Year', ['2', '0', '2', '7'], FILLED, 'Nn');
export const YearTwoZeroTwoSevenNu = parity('Year', ['2', '0', '2', '7'], FILLED, 'Nu');
export const EmptyMonthOneThreeSs = parity('Month', ['1', '3'], null, 'Ss');
export const EmptyMonthOneThreeSi = parity('Month', ['1', '3'], null, 'Si');
export const EmptyMonthOneThreeNs = parity('Month', ['1', '3'], null, 'Ns');
export const EmptyMonthOneThreeNi = parity('Month', ['1', '3'], null, 'Ni');
export const EmptyMonthOneThreeNn = parity('Month', ['1', '3'], null, 'Nn');
export const EmptyMonthOneThreeNu = parity('Month', ['1', '3'], null, 'Nu');
export const DayRetypeOneFiveSs = parity('Day', ['1', '5'], FILLED, 'Ss');
export const DayRetypeOneFiveSi = parity('Day', ['1', '5'], FILLED, 'Si');
export const DayRetypeOneFiveNs = parity('Day', ['1', '5'], FILLED, 'Ns');
export const DayRetypeOneFiveNi = parity('Day', ['1', '5'], FILLED, 'Ni');
export const DayRetypeOneFiveNn = parity('Day', ['1', '5'], FILLED, 'Nn');
export const DayRetypeOneFiveNu = parity('Day', ['1', '5'], FILLED, 'Nu');
export const MonthRetypeZeroOneSs = parity('Month', ['0', '1'], FILLED, 'Ss');
export const MonthRetypeZeroOneSi = parity('Month', ['0', '1'], FILLED, 'Si');
export const MonthRetypeZeroOneNs = parity('Month', ['0', '1'], FILLED, 'Ns');
export const MonthRetypeZeroOneNi = parity('Month', ['0', '1'], FILLED, 'Ni');
export const MonthRetypeZeroOneNn = parity('Month', ['0', '1'], FILLED, 'Nn');
export const MonthRetypeZeroOneNu = parity('Month', ['0', '1'], FILLED, 'Nu');
export const MonthRetypeZeroOneNnAsync0 = parity('Month', ['0', '1'], FILLED, 'NnAsync0');
export const MonthRetypeZeroOneNnAsync50 = parity('Month', ['0', '1'], FILLED, 'NnAsync50');
export const MonthRetypeZeroOneNnAfterRerender = parity('Month', ['0', '1'], FILLED, 'NnAfterRerender');
export const YearRetypeTwoZeroTwoSixSs = parity('Year', ['2', '0', '2', '6'], FILLED, 'Ss');
export const YearRetypeTwoZeroTwoSixSi = parity('Year', ['2', '0', '2', '6'], FILLED, 'Si');
export const YearRetypeTwoZeroTwoSixNs = parity('Year', ['2', '0', '2', '6'], FILLED, 'Ns');
export const YearRetypeTwoZeroTwoSixNi = parity('Year', ['2', '0', '2', '6'], FILLED, 'Ni');
export const YearRetypeTwoZeroTwoSixNn = parity('Year', ['2', '0', '2', '6'], FILLED, 'Nn');
export const YearRetypeTwoZeroTwoSixNu = parity('Year', ['2', '0', '2', '6'], FILLED, 'Nu');
export const FirstDayOneFiveSs = parity('Day', ['1', '5'], JAN_FIRST, 'Ss');
export const FirstDayOneFiveSi = parity('Day', ['1', '5'], JAN_FIRST, 'Si');
export const FirstDayOneFiveNs = parity('Day', ['1', '5'], JAN_FIRST, 'Ns');
export const FirstDayOneFiveNi = parity('Day', ['1', '5'], JAN_FIRST, 'Ni');
export const FirstDayOneFiveNn = parity('Day', ['1', '5'], JAN_FIRST, 'Nn');
export const FirstDayOneFiveNu = parity('Day', ['1', '5'], JAN_FIRST, 'Nu');
export const FirstDayZeroOneTwoSs = parity('Day', ['0', '1', '2'], JAN_FIRST, 'Ss');
export const FirstDayZeroOneTwoSi = parity('Day', ['0', '1', '2'], JAN_FIRST, 'Si');
export const FirstDayZeroOneTwoNs = parity('Day', ['0', '1', '2'], JAN_FIRST, 'Ns');
export const FirstDayZeroOneTwoNi = parity('Day', ['0', '1', '2'], JAN_FIRST, 'Ni');
export const FirstDayZeroOneTwoNn = parity('Day', ['0', '1', '2'], JAN_FIRST, 'Nn');
export const FirstDayZeroOneTwoNu = parity('Day', ['0', '1', '2'], JAN_FIRST, 'Nu');
export const ThirdDayThreeOneSs = parity('Day', ['3', '1'], MARCH_THIRD, 'Ss');
export const ThirdDayThreeOneSi = parity('Day', ['3', '1'], MARCH_THIRD, 'Si');
export const ThirdDayThreeOneNs = parity('Day', ['3', '1'], MARCH_THIRD, 'Ns');
export const ThirdDayThreeOneNi = parity('Day', ['3', '1'], MARCH_THIRD, 'Ni');
export const ThirdDayThreeOneNn = parity('Day', ['3', '1'], MARCH_THIRD, 'Nn');
export const ThirdDayThreeOneNu = parity('Day', ['3', '1'], MARCH_THIRD, 'Nu');
export const JanuaryMonthOneZeroSs = parity('Month', ['1', '0'], JAN_FIRST, 'Ss');
export const JanuaryMonthOneZeroSi = parity('Month', ['1', '0'], JAN_FIRST, 'Si');
export const JanuaryMonthOneZeroNs = parity('Month', ['1', '0'], JAN_FIRST, 'Ns');
export const JanuaryMonthOneZeroNi = parity('Month', ['1', '0'], JAN_FIRST, 'Ni');
export const JanuaryMonthOneZeroNn = parity('Month', ['1', '0'], JAN_FIRST, 'Nn');
export const JanuaryMonthOneZeroNu = parity('Month', ['1', '0'], JAN_FIRST, 'Nu');
export const JanuaryMonthOneOneSs = parity('Month', ['1', '1'], JAN_FIRST, 'Ss');
export const JanuaryMonthOneOneSi = parity('Month', ['1', '1'], JAN_FIRST, 'Si');
export const JanuaryMonthOneOneNs = parity('Month', ['1', '1'], JAN_FIRST, 'Ns');
export const JanuaryMonthOneOneNi = parity('Month', ['1', '1'], JAN_FIRST, 'Ni');
export const JanuaryMonthOneOneNn = parity('Month', ['1', '1'], JAN_FIRST, 'Nn');
export const JanuaryMonthOneOneNu = parity('Month', ['1', '1'], JAN_FIRST, 'Nu');
export const YearRetypeThenOneMoreSs = parity('Year', ['2', '0', '2', '6', '7'], FILLED, 'Ss');
export const YearRetypeThenOneMoreSi = parity('Year', ['2', '0', '2', '6', '7'], FILLED, 'Si');
export const YearRetypeThenOneMoreNs = parity('Year', ['2', '0', '2', '6', '7'], FILLED, 'Ns');
export const YearRetypeThenOneMoreNi = parity('Year', ['2', '0', '2', '6', '7'], FILLED, 'Ni');
export const YearRetypeThenOneMoreNn = parity('Year', ['2', '0', '2', '6', '7'], FILLED, 'Nn');
export const YearRetypeThenOneMoreNu = parity('Year', ['2', '0', '2', '6', '7'], FILLED, 'Nu');
export const MonthZeroSs = parity('Month', ['0'], FILLED, 'Ss');
export const MonthZeroSi = parity('Month', ['0'], FILLED, 'Si');
export const MonthZeroNs = parity('Month', ['0'], FILLED, 'Ns');
export const MonthZeroNi = parity('Month', ['0'], FILLED, 'Ni');
export const MonthZeroNn = parity('Month', ['0'], FILLED, 'Nn');
export const MonthZeroNu = parity('Month', ['0'], FILLED, 'Nu');
export const MonthZeroNnAsync0 = parity('Month', ['0'], FILLED, 'NnAsync0');
export const MonthZeroNnAsync50 = parity('Month', ['0'], FILLED, 'NnAsync50');
export const MonthZeroNnAfterRerender = parity('Month', ['0'], FILLED, 'NnAfterRerender');
export const DayZeroSs = parity('Day', ['0'], FILLED, 'Ss');
export const DayZeroSi = parity('Day', ['0'], FILLED, 'Si');
export const DayZeroNs = parity('Day', ['0'], FILLED, 'Ns');
export const DayZeroNi = parity('Day', ['0'], FILLED, 'Ni');
export const DayZeroNn = parity('Day', ['0'], FILLED, 'Nn');
export const DayZeroNu = parity('Day', ['0'], FILLED, 'Nu');
export const DayZeroThreeSs = parity('Day', ['0', '3'], MARCH_THIRD, 'Ss');
export const DayZeroThreeSi = parity('Day', ['0', '3'], MARCH_THIRD, 'Si');
export const DayZeroThreeNs = parity('Day', ['0', '3'], MARCH_THIRD, 'Ns');
export const DayZeroThreeNi = parity('Day', ['0', '3'], MARCH_THIRD, 'Ni');
export const DayZeroThreeNn = parity('Day', ['0', '3'], MARCH_THIRD, 'Nn');
export const DayZeroThreeNu = parity('Day', ['0', '3'], MARCH_THIRD, 'Nu');
export const DayZeroThreeNnAsync0 = parity('Day', ['0', '3'], MARCH_THIRD, 'NnAsync0');
export const DayZeroThreeNnAsync50 = parity('Day', ['0', '3'], MARCH_THIRD, 'NnAsync50');
export const DayZeroThreeNnAfterRerender = parity('Day', ['0', '3'], MARCH_THIRD, 'NnAfterRerender');
export const YearZeroSs = parity('Year', ['0'], FILLED, 'Ss');
export const YearZeroSi = parity('Year', ['0'], FILLED, 'Si');
export const YearZeroNs = parity('Year', ['0'], FILLED, 'Ns');
export const YearZeroNi = parity('Year', ['0'], FILLED, 'Ni');
export const YearZeroNn = parity('Year', ['0'], FILLED, 'Nn');
export const YearZeroNu = parity('Year', ['0'], FILLED, 'Nu');
export const MonthZeroThenParentSetSs = parity('Month', ['0', '@set:2026-02-20'], FILLED, 'Ss');
export const MonthZeroThenParentSetSi = parity('Month', ['0', '@set:2026-02-20'], FILLED, 'Si');
export const MonthZeroThenParentSetNs = parity('Month', ['0', '@set:2026-02-20'], FILLED, 'Ns');
export const MonthZeroThenParentSetNi = parity('Month', ['0', '@set:2026-02-20'], FILLED, 'Ni');
export const MonthZeroThenParentSetNn = parity('Month', ['0', '@set:2026-02-20'], FILLED, 'Nn');
export const MonthZeroThenParentSetNu = parity('Month', ['0', '@set:2026-02-20'], FILLED, 'Nu');
export const MonthZeroThenParentSetNnAsync0 = parity('Month', ['0', '@set:2026-02-20'], FILLED, 'NnAsync0');
export const MonthZeroThenParentSetNnAsync50 = parity('Month', ['0', '@set:2026-02-20'], FILLED, 'NnAsync50');
export const MonthZeroThenParentSetNnAfterRerender = parity(
  'Month',
  ['0', '@set:2026-02-20'],
  FILLED,
  'NnAfterRerender',
);
export const ParentClearWithoutEditSs = parity('Month', ['@clear'], FILLED, 'Ss');
export const ParentClearWithoutEditSi = parity('Month', ['@clear'], FILLED, 'Si');
export const ParentClearWithoutEditNs = parity('Month', ['@clear'], FILLED, 'Ns');
export const ParentClearWithoutEditNi = parity('Month', ['@clear'], FILLED, 'Ni');
export const ParentClearWithoutEditNn = parity('Month', ['@clear'], FILLED, 'Nn');
export const ParentClearWithoutEditNu = parity('Month', ['@clear'], FILLED, 'Nu');
export const ParentClearWithoutEditNnAsync0 = parity('Month', ['@clear'], FILLED, 'NnAsync0');
export const ParentClearWithoutEditNnAsync50 = parity('Month', ['@clear'], FILLED, 'NnAsync50');
export const ParentClearWithoutEditNnAfterRerender = parity('Month', ['@clear'], FILLED, 'NnAfterRerender');
export const ParentClearAfterAcceptedEditSs = parity('Month', ['0', '1', '@clear'], FILLED, 'Ss');
export const ParentClearAfterAcceptedEditSi = parity('Month', ['0', '1', '@clear'], FILLED, 'Si');
export const ParentClearAfterAcceptedEditNs = parity('Month', ['0', '1', '@clear'], FILLED, 'Ns');
export const ParentClearAfterAcceptedEditNi = parity('Month', ['0', '1', '@clear'], FILLED, 'Ni');
export const ParentClearAfterAcceptedEditNn = parity('Month', ['0', '1', '@clear'], FILLED, 'Nn');
export const ParentClearAfterAcceptedEditNu = parity('Month', ['0', '1', '@clear'], FILLED, 'Nu');
export const ParentClearAfterAcceptedEditNnAsync0 = parity('Month', ['0', '1', '@clear'], FILLED, 'NnAsync0');
export const ParentClearAfterAcceptedEditNnAsync50 = parity('Month', ['0', '1', '@clear'], FILLED, 'NnAsync50');
export const ParentClearAfterAcceptedEditNnAfterRerender = parity(
  'Month',
  ['0', '1', '@clear'],
  FILLED,
  'NnAfterRerender',
);
export const ParentClearWhileInvalidDraftSs = parity('Month', ['0', '@clear'], FILLED, 'Ss');
export const ParentClearWhileInvalidDraftSi = parity('Month', ['0', '@clear'], FILLED, 'Si');
export const ParentClearWhileInvalidDraftNs = parity('Month', ['0', '@clear'], FILLED, 'Ns');
export const ParentClearWhileInvalidDraftNi = parity('Month', ['0', '@clear'], FILLED, 'Ni');
export const ParentClearWhileInvalidDraftNn = parity('Month', ['0', '@clear'], FILLED, 'Nn');
export const ParentClearWhileInvalidDraftNu = parity('Month', ['0', '@clear'], FILLED, 'Nu');
export const ParentClearAfterBlurWhileInvalidDraftSs = parity('Month', ['0', '@blur', '@clear'], FILLED, 'Ss');
export const ParentClearAfterBlurWhileInvalidDraftSi = parity('Month', ['0', '@blur', '@clear'], FILLED, 'Si');
export const ParentClearAfterBlurWhileInvalidDraftNs = parity('Month', ['0', '@blur', '@clear'], FILLED, 'Ns');
export const ParentClearAfterBlurWhileInvalidDraftNi = parity('Month', ['0', '@blur', '@clear'], FILLED, 'Ni');
export const ParentClearAfterBlurWhileInvalidDraftNn = parity('Month', ['0', '@blur', '@clear'], FILLED, 'Nn');
export const ParentClearAfterBlurWhileInvalidDraftNu = parity('Month', ['0', '@blur', '@clear'], FILLED, 'Nu');
export const NnSyncEchoThenUnrelatedRerenderNn = parity('Month', ['0', '@rerender', '@rerender'], FILLED, 'Nn');
export const ParentClearWithRerenderWhileInvalidDraftNn = parity('Month', ['0', '@clear', '@rerender'], FILLED, 'Nn');
export const UnrelatedRerenderThenDigitNn = parity('Month', ['0', '@rerender', '1'], FILLED, 'Nn');
export const NnSyncEchoThenUnrelatedRerenderNu = parity('Month', ['0', '@rerender', '@rerender'], FILLED, 'Nu');
export const ParentClearWithRerenderWhileInvalidDraftNu = parity('Month', ['0', '@clear', '@rerender'], FILLED, 'Nu');
export const UnrelatedRerenderThenDigitNu = parity('Month', ['0', '@rerender', '1'], FILLED, 'Nu');
// Empty field, value null from the start, null consumer: every NaN publication is answered with a no-op null.
export const EmptyNullTypeFullDateNn = parity('Day', ['1', '5', '0', '1', '2', '0', '2', '6'], EMPTY_NULL, 'Nn');
export const EmptyNullTypeFullDateNu = parity('Day', ['1', '5', '0', '1', '2', '0', '2', '6'], EMPTY_NULL, 'Nu');
