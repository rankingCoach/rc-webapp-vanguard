import '@testing-library/jest-dom/vitest';

import { act, fireEvent, render, within } from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, expect, it } from 'vitest';

import { DatePicker as FrozenDatePicker, type LegacyDatePickerProps as DatePickerProps } from './_DatePicker.mui-reference';
import { DatePickerOwnLegacy as DatePicker } from './_date-picker-own-fixture.reference';

/**
 * Sequential keystrokes in a FILLED section of the DatePicker (V2 final4 cell `reject13`), against the frozen .472
 * wrapper (MUI X 9.17). A browser keystroke replaces the section text only while that text is selected; otherwise it
 * inserts at the caret. The model below does the same, so a section that loses its selection after a keystroke that
 * leaves the date unchanged shows up here (the DateField differential runs the field without the picker, where every
 * edit re-renders and re-selects).
 */
const initial = Date.UTC(2026, 0, 15);

const keystroke = (target: HTMLElement, char: string) => {
  const text = target.textContent ?? '';
  const selected = window.getSelection()?.toString() ?? '';
  target.textContent = selected && selected === text ? char : text + char;
  fireEvent.input(target, { inputType: 'insertText', data: char });
};

const observe = (Impl: React.ComponentType<DatePickerProps>, section: string, chars: string[]) => {
  let latest: number | null | undefined = initial;
  const Host = () => {
    const [value, setValue] = useState<number | undefined>(initial);
    return (
      <Impl
        value={value}
        locale="en"
        label="Date"
        onChange={(next) => {
          latest = next;
          if (typeof next === 'number' && !Number.isNaN(next)) setValue(next);
        }}
      />
    );
  };
  const view = render(<Host />);
  try {
    const group = within(view.container).getByRole('group');
    const spin = (name: string) => within(group).getByRole('spinbutton', { name });
    act(() => spin(section).focus());
    const steps = chars.map((char) => {
      const active = document.activeElement as HTMLElement;
      keystroke(active, char);
      const now = document.activeElement as HTMLElement | null;
      return {
        char,
        focused: now?.getAttribute('aria-label') ?? null,
        selected: window.getSelection()?.toString() ?? '',
        sections: [...group.querySelectorAll('[role="spinbutton"]')].map((s) => s.textContent).join('|'),
      };
    });
    return { steps, value: typeof latest === 'number' ? new Date(latest).toISOString().slice(0, 10) : latest };
  } finally {
    view.unmount();
    window.getSelection()?.removeAllRanges();
  }
};

afterEach(() => window.getSelection()?.removeAllRanges());

// Month "0","0" is not modelled: the jsdom keystroke model does not reproduce the browser for "00" (model limit,
// documented 2026-11-28); the real-Chromium cell in _DatePickerSectionTypingParity.stories.tsx is the evidence.
it.each([
  ['Month', ['1', '3']],
  ['Day', ['3', '5']],
  ['Year', ['2', '0', '2', '7']],
] as const)('types %s %j into a filled section like the frozen picker', (section, chars) => {
  expect(observe(DatePicker, section, [...chars])).toEqual(observe(FrozenDatePicker, section, [...chars]));
});
