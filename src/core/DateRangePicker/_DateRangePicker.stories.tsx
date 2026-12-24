import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { readPresetStyles, withoutStorybookTheme } from "@test-utils/storybook-preset-styles";
import { userEvent as browserUserEvent } from "@test-utils/storybook-browser-events";
import { DateRangePicker } from "./DateRangePicker";
import { Story } from "./stories/_DateRangePicker.default";
import { Default as _Default } from "./stories/Default.story";
import { WithOnDateRangeSelect as _WithOnDateRangeSelect } from "./stories/WithOnDateRangeSelect.story";
import { WithInteraction as _WithInteraction } from "./stories/WithInteraction.story";
import { WithMinMaxDate as _WithMinMaxDate } from "./stories/WithMinMaxDate.story";
import { WithCustomRanges as _WithCustomRanges } from "./stories/WithCustomRanges.story";
import { WithCallback as _WithCallback } from "./stories/WithCallback.story";
import { Disabled as _Disabled } from "./stories/Disabled.story";
import { RangeSelectorTest as _RangeSelectorTest } from "./stories/RangeSelectorTest.story";
import { PopoverCloseTest as _PopoverCloseTest } from "./stories/PopoverCloseTest.story";
import { InvalidInterval as _InvalidInterval } from "./stories/InvalidInterval.story";
import { RightEdgeTest as _RightEdgeTest } from "./stories/RightEdgeTest.story";

export const Default: Story = { ..._Default };
export const WithOnDateRangeSelect: Story = { ..._WithOnDateRangeSelect };
export const WithInteraction: Story = { ..._WithInteraction };
export const WithMinMaxDate: Story = { ..._WithMinMaxDate };
export const WithCustomRanges: Story = { ..._WithCustomRanges };
export const WithCallback: Story = { ..._WithCallback };
export const Disabled: Story = { ..._Disabled };
export const RangeSelectorTest: Story = { ..._RangeSelectorTest };
export const PopoverCloseTest: Story = { ..._PopoverCloseTest };
export const InvalidInterval: Story = { ..._InvalidInterval };
export const RightEdgeTest: Story = { ..._RightEdgeTest };

const presetChange = fn();

export const KeyboardPresets: Story = {
  render: () => <DateRangePicker onValueChange={presetChange} />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByTestId("rangeselector-reference-input"));
    const presets = within(await within(document.body).findByRole("tooltip"));
    const enter = await presets.findByRole("button", { name: "Last 30 days" });
    const space = presets.getByRole("button", { name: "Last 6 months" });
    presetChange.mockClear();

    enter.focus();
    await browserUserEvent.keyboard("{Enter}");
    await expect(presetChange).toHaveBeenNthCalledWith(
      1,
      { startDate: expect.any(Date), endDate: expect.any(Date) },
      expect.objectContaining({
        origin: "MANUAL",
        reason: "item-press",
        source: "keyboard",
        event: expect.objectContaining({ key: "Enter", target: enter }),
      }),
    );

    space.focus();
    await browserUserEvent.keyboard("[Space]");
    await expect(presetChange).toHaveBeenNthCalledWith(
      2,
      { startDate: expect.any(Date), endDate: expect.any(Date) },
      expect.objectContaining({
        origin: "MANUAL",
        reason: "item-press",
        source: "keyboard",
        event: expect.objectContaining({ key: " ", target: space }),
      }),
    );
    await expect(presetChange).toHaveBeenCalledTimes(2);
  },
};

export default {
  ...SbDecorator({
    title: "Vanguard/DateRangePicker",
    component: DateRangePicker,
    extra: {
      argTypes: {
        onValueChange: { table: { disable: true } },
        ranges: { table: { disable: true } },
      },
    },
    opts: {
      withRedux: true,
    },
  }),
};

export const PresetRangeFill: Story = {
  render: () => (
    <DateRangePicker testId="range-fill" startDate={new Date(2026, 2, 10)} endDate={new Date(2026, 2, 14)} />
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByTestId('range-fill-left-reference-container'));
    const popup = await waitFor(() => {
      const panel = document.querySelector<HTMLElement>('.date-range-picker-dropdown');
      expect(panel?.querySelector('.rdrInRange')).toBeTruthy();
      return panel!;
    });
    popup.style.setProperty('--p100', '#badcee');
    const read = () => ['.rdrStartEdge', '.rdrInRange', '.rdrEndEdge'].map((selector) =>
      getComputedStyle(popup.querySelector(selector)!).backgroundColor,
    );
    const original = Array(3).fill('rgb(186, 220, 238)');
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: original, designLanguageDark: original,
      defaultLookLight: Array(3).fill('oklch(0.97 0 0)'), defaultLookDark: Array(3).fill('oklch(0.269 0 0)'),
    });
  },
};

export const CalendarWeekdayGeometry: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <DateRangePicker
      testId="calendar-alignment"
      startDate={new Date(2026, 2, 10, 12)}
      endDate={new Date(2026, 2, 14, 12)}
    />
  ),
  play: async ({ canvasElement }) => {
    await browserUserEvent.click(within(canvasElement).getByTestId('calendar-alignment-left-reference-container'));
    const panel = await waitFor(() => {
      const popup = document.querySelector<HTMLElement>('.date-range-picker-dropdown');
      expect(popup?.querySelector('.rdrInRange')).toBeTruthy();
      return popup!;
    });

    const weekdayText = /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat)$/;
    const weekdays = [...panel.querySelectorAll<HTMLElement>('[data-slot="text"]')]
      .filter(label => weekdayText.test(label.textContent?.trim() ?? ''));
    const firstWeek = [...panel.querySelectorAll<HTMLElement>('.rdrDays .rdrDay')].slice(0, 7);
    expect(weekdays).toHaveLength(7);
    expect(firstWeek).toHaveLength(7);

    const center = (node: HTMLElement) => {
      const { x, width } = node.getBoundingClientRect();
      return x + width / 2;
    };
    const readGeometry = () => {
      const weekdayRow = weekdays[0].parentElement!.parentElement!.getBoundingClientRect();
      return {
        columnError: Math.max(...weekdays.map((label, index) => Math.abs(center(label) - center(firstWeek[index])))),
        rowGap: firstWeek[0].getBoundingClientRect().top - weekdayRow.bottom,
      };
    };
    const check = (daySize: number, calendarPaddingTop: number) => {
      const geometry = readPresetStyles(() => ({
        ...readGeometry(),
        dayWidth: firstWeek[0].getBoundingClientRect().width,
      }));
      for (const [mode, { columnError, rowGap, dayWidth }] of [
        ['light', geometry.defaultLookLight], ['dark', geometry.defaultLookDark],
      ] as const) {
        expect.soft(dayWidth, `${mode}: day width`).toBe(daySize);
        expect.soft(columnError, `${mode}: weekday and date column center error`).toBeLessThan(1);
        expect.soft(rowGap, `${mode}: gap below weekdays equals calendar top padding`).toBeCloseTo(calendarPaddingTop, 0);
      }
    };
    check(32, 12);

    panel.style.setProperty('--vgk-date-calendar-day-size', '40px');
    panel.style.setProperty('--vgk-date-range-picker-calendar-padding', '5px 13px 9px 16px');
    try {
      check(40, 5);
    } finally {
      panel.style.removeProperty('--vgk-date-calendar-day-size');
      panel.style.removeProperty('--vgk-date-range-picker-calendar-padding');
    }
  },
};

export const HostlessCalendarPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <DateRangePicker testId="hostless-range" startDate={new Date(2026, 2, 10)} endDate={new Date(2026, 2, 14)} />
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByTestId('hostless-range-left-reference-container'));
    const panel = await waitFor(() => {
      const popup = document.querySelector<HTMLElement>('.date-range-picker-dropdown');
      expect(popup?.querySelector('.rdrInRange')).toBeTruthy();
      return popup!;
    });
    const element = (selector: string) => {
      const match = panel.querySelector(selector);
      if (!match) throw new Error(`Missing calendar element: ${selector}`);
      return match;
    };
    const read = () => ({
      surface: getComputedStyle(panel).backgroundColor,
      shadow: getComputedStyle(panel).boxShadow !== 'none',
      calendar: getComputedStyle(element('.rdrCalendarWrapper')).color,
      endpoint: getComputedStyle(element('.rdrStartEdge'), '::after').backgroundColor,
      endpointInk: getComputedStyle(element('.rdrStartEdge ~ .rdrDayNumber span')).color,
      rangeInk: getComputedStyle(element('.rdrInRange ~ .rdrDayNumber span')).color,
    });
    const readCalendar = () => {
      const calendar = getComputedStyle(element('.rdrCalendarWrapper'));
      const day = element('.rdrDay:not(.rdrDayPassive, .rdrDayDisabled):has(> .rdrDayNumber:first-child)');
      const endpoint = element('.rdrStartEdge');
      const endpointShape = ['.rdrStartEdge', '.rdrEndEdge'].map((selector) => {
        const { width, height, borderRadius } = getComputedStyle(element(selector), '::after');
        return [width, height, borderRadius];
      });
      const { borderRadius, borderTopWidth, padding } = getComputedStyle(panel);
      const monthPadding = getComputedStyle(element('.rdrMonths')).padding;
      return {
        surface: calendar.backgroundColor,
        dayInk: getComputedStyle(day.querySelector('.rdr-day-number-rc-btn')!).color,
        width: day.getBoundingClientRect().width,
        height: day.getBoundingClientRect().height,
        rangeHeight: element('.rdrInRange').getBoundingClientRect().height,
        endpointHeight: endpoint.getBoundingClientRect().height,
        endpointShape,
        panelShape: { borderRadius, borderTopWidth, padding },
        calendarInset: monthPadding,
      };
    };
    const hostless = readPresetStyles(read);
    expect(hostless.defaultLookLight).toEqual({
      surface: 'oklch(1 0 0)', shadow: true, calendar: 'oklch(0.145 0 0)',
      endpoint: 'oklch(0.205 0 0)', endpointInk: 'oklch(0.985 0 0)',
      rangeInk: 'oklch(0.205 0 0)',
    });
    expect(hostless.defaultLookDark).toEqual({
      surface: 'oklch(0.205 0 0)', shadow: true, calendar: 'oklch(0.985 0 0)',
      endpoint: 'oklch(0.922 0 0)', endpointInk: 'oklch(0.205 0 0)',
      rangeInk: 'oklch(0.985 0 0)',
    });
    const calendar = readPresetStyles(readCalendar);
    const compact = {
      width: 32, height: 32, rangeHeight: 32, endpointHeight: 32,
      endpointShape: [['32px', '32px', '8px'], ['32px', '32px', '8px']],
      panelShape: { borderRadius: '8px', borderTopWidth: '1px', padding: '0px' },
      calendarInset: '12px',
    };
    expect([calendar.defaultLookDark, calendar.defaultLookLight]).toEqual([
      { ...compact, surface: 'oklch(0.205 0 0)', dayInk: 'oklch(0.985 0 0)' },
      { ...compact, surface: 'oklch(1 0 0)', dayInk: 'oklch(0.145 0 0)' },
    ]);
    expect(calendar.designLanguageDark).toMatchObject({
      height: 44, rangeHeight: 44, endpointShape: [['40px', '40px', '50%'], ['40px', '40px', '50%']],
      panelShape: { borderRadius: '4px', borderTopWidth: '0px', padding: '8px 0px' },
    });

    const reference = document.createElement('span');
    reference.style.position = 'absolute';
    reference.style.boxShadow = 'var(--vgk-role-sh-pop)';
    panel.append(reference);
    try {
      const shadows = readPresetStyles(() => getComputedStyle(panel).boxShadow === getComputedStyle(reference).boxShadow);
      expect([shadows.defaultLookLight, shadows.defaultLookDark]).toEqual([true, true]);
    } finally {
      reference.remove();
    }

    const restoration = {
      '--vgk-date-range-picker-panel-radius': '4px',
      '--vgk-date-range-picker-panel-border-width': '0px',
      '--vgk-date-range-picker-panel-padding': '8px 0px',
      '--vgk-date-range-picker-panel-shadow': 'var(--vanguard-date-range-picker-legacy-panel-shadow)',
      '--vgk-date-range-picker-calendar-padding': '0px',
      '--vgk-date-range-picker-endpoint-inset': '2px',
      '--vgk-date-range-picker-endpoint-radius': '50%',
    };
    reference.style.boxShadow = 'var(--vanguard-date-range-picker-legacy-panel-shadow)';
    panel.append(reference);
    for (const [name, value] of Object.entries(restoration)) panel.style.setProperty(name, value);
    try {
      const geometry = readPresetStyles(readCalendar);
      const shadow = readPresetStyles(() => getComputedStyle(panel).boxShadow === getComputedStyle(reference).boxShadow);
      for (const preset of ['defaultLookLight', 'defaultLookDark'] as const) {
        expect(geometry[preset]).toMatchObject({
          endpointShape: [['28px', '28px', '50%'], ['28px', '28px', '50%']],
          panelShape: { borderRadius: '4px', borderTopWidth: '0px', padding: '8px 0px' },
          calendarInset: '0px',
        });
        expect(shadow[preset]).toBe(true);
      }
    } finally {
      for (const name of Object.keys(restoration)) panel.style.removeProperty(name);
      reference.remove();
    }

    for (const [name, value] of Object.entries({
      '--fn-bg-surface': '#123456', '--fn-shadow': '#234567', '--fn-fg': '#345678',
      '--fn-divider-gl': '#7b8190',
      '--fn-bg-cta': '#6789ab', '--fn-bg-cta-fg': '#789abc', '--fn-fg-cta': '#89abcd',
    })) panel.style.setProperty(name, value);
    const hosted = {
      surface: 'rgb(18, 52, 86)', shadow: true, calendar: 'rgb(52, 86, 120)',
      endpoint: 'rgb(103, 137, 171)', endpointInk: 'rgb(120, 154, 188)',
      rangeInk: 'rgb(137, 171, 205)',
    };
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: hosted, designLanguageDark: hosted, defaultLookLight: hosted, defaultLookDark: hosted,
    });
    const shadows = readPresetStyles(() => getComputedStyle(panel).boxShadow);
    expect(shadows.defaultLookLight).toBe(shadows.designLanguageLight);
    expect(shadows.defaultLookDark).toBe(shadows.designLanguageDark);
    expect(readPresetStyles(() => getComputedStyle(panel).borderTopColor).defaultLookDark).toBe('rgb(123, 129, 144)');
    expect(readPresetStyles(readCalendar).defaultLookDark).toMatchObject({
      surface: 'rgb(18, 52, 86)',
      dayInk: 'rgb(52, 86, 120)',
    });
  },
};

export const DefaultCalendarTypeAndTriggerIcons: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <DateRangePicker testId="calendar-review" startDate={new Date(2026, 2, 10)} endDate={new Date(2026, 2, 14)} />
  ),
  play: async ({ canvasElement }) => {
    const icons = await waitFor(() => {
      const paths = [...canvasElement.querySelectorAll('[data-icon="calendar"] svg path')];
      expect(paths).toHaveLength(2);
      return paths;
    });
    const ink = () => icons.map((icon) => getComputedStyle(icon).fill);
    const trigger = within(canvasElement).getByTestId('calendar-review-left-reference-container');
    await userEvent.click(trigger);
    const range = await waitFor(() => {
      const node = document.querySelector('.date-range-picker-dropdown .rdrInRange');
      expect(node).not.toBeNull();
      return node!;
    });
    const day = range.parentElement!.querySelector('.rdr-day-number-rc-btn')!;
    const paint = readPresetStyles(() => ({
      font: getComputedStyle(day).fontFamily,
      range: getComputedStyle(range).backgroundColor,
      icons: ink(),
    }));
    expect([paint.defaultLookLight, paint.defaultLookDark]).toEqual([
      { font: 'ui-sans-serif, system-ui, sans-serif', range: 'oklch(0.97 0 0)', icons: ['oklch(0.556 0 0)', 'oklch(0.556 0 0)'] },
      { font: 'ui-sans-serif, system-ui, sans-serif', range: 'oklch(0.269 0 0)', icons: ['oklch(0.708 0 0)', 'oklch(0.708 0 0)'] },
    ]);

    canvasElement.style.setProperty('--n400', '#123456');
    range.closest<HTMLElement>('.date-range-picker-dropdown')!.style.setProperty('--text-typeface', 'Georgia, serif');
    const hosted = readPresetStyles(() => ({ font: getComputedStyle(day).fontFamily, icons: ink() })).defaultLookDark;
    expect(hosted).toEqual({ font: 'Georgia, serif', icons: ['rgb(18, 52, 86)', 'rgb(18, 52, 86)'] });
  },
};

const marchRange = {
  testId: 'march-range',
  startDate: new Date(2026, 2, 10, 12),
  endDate: new Date(2026, 2, 14, 12),
};

const openMarchRange = async (canvasElement: HTMLElement) => {
  await browserUserEvent.click(within(canvasElement).getByTestId('march-range-left-reference-container'));
  return waitFor(() => {
    const calendar = document.querySelector<HTMLElement>('.date-range-picker-dropdown .rdrCalendarWrapper');
    expect(calendar?.querySelector('.rdrInRange')).toBeTruthy();
    return calendar!;
  });
};

const inCalendarLooks = async (check: (look: string) => void | Promise<void>) => {
  const body = document.body;
  const previous = body.getAttribute('data-design-language');
  try {
    for (const [label, look] of [['Classic', null], ['designLanguage', ''], ['default', 'default']] as const) {
      if (look === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', look);
      await check(label);
    }
  } finally {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
  }
};

const dayOf = (day: Element) => Number(day.querySelector('.rdr-day-number-rc-btn')?.textContent);

export const WeekdayLabelsFollowCalendarOrder: Story = {
  render: () => <DateRangePicker {...marchRange} />,
  play: async ({ canvasElement }) => {
    const calendar = await openMarchRange(canvasElement);
    const weekdays = calendar.querySelector('[data-slot="date-range-weekdays"]')!;
    const days = [...calendar.querySelectorAll('.rdrDays .rdrDay')];
    const marchFirst = days.find(day => !day.classList.contains('rdrDayPassive') && dayOf(day) === 1)!;
    await inCalendarLooks(look => {
      expect(days.indexOf(marchFirst) % 7, look).toBe(6);
      expect([...weekdays.children].map(label => label.textContent?.trim()), look).toEqual([
        'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun',
      ]);
    });
  },
};
