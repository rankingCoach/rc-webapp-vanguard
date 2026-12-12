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
      shadcnLight: Array(3).fill('oklch(0.97 0 0)'), shadcnDark: Array(3).fill('oklch(0.269 0 0)'),
    });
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
      return {
        surface: calendar.backgroundColor,
        dayInk: getComputedStyle(day.querySelector('.rdr-day-number-rc-btn')!).color,
        width: day.getBoundingClientRect().width,
        height: day.getBoundingClientRect().height,
        rangeHeight: element('.rdrInRange').getBoundingClientRect().height,
        endpointHeight: endpoint.getBoundingClientRect().height,
        endpointDiscWidth: getComputedStyle(endpoint, '::after').width,
      };
    };
    const hostless = readPresetStyles(read);
    expect(hostless.shadcnLight).toEqual({
      surface: 'oklch(1 0 0)', shadow: true, calendar: 'oklch(0.145 0 0)',
      endpoint: 'oklch(0.205 0 0)', endpointInk: 'oklch(0.985 0 0)',
      rangeInk: 'oklch(0.205 0 0)',
    });
    expect(hostless.shadcnDark).toEqual({
      surface: 'oklch(0.205 0 0)', shadow: true, calendar: 'oklch(0.985 0 0)',
      endpoint: 'oklch(0.922 0 0)', endpointInk: 'oklch(0.205 0 0)',
      rangeInk: 'oklch(0.985 0 0)',
    });
    const calendar = readPresetStyles(readCalendar);
    const compact = { width: 32, height: 32, rangeHeight: 32, endpointHeight: 32, endpointDiscWidth: '28px' };
    expect([calendar.shadcnDark, calendar.shadcnLight]).toEqual([
      { ...compact, surface: 'oklch(0.205 0 0)', dayInk: 'oklch(0.985 0 0)' },
      { ...compact, surface: 'oklch(1 0 0)', dayInk: 'oklch(0.145 0 0)' },
    ]);
    expect(calendar.designLanguageDark).toMatchObject({ height: 44, rangeHeight: 44, endpointDiscWidth: '40px' });

    for (const [name, value] of Object.entries({
      '--fn-bg-surface': '#123456', '--fn-shadow': '#234567', '--fn-fg': '#345678',
      '--fn-bg-cta': '#6789ab', '--fn-bg-cta-fg': '#789abc', '--fn-fg-cta': '#89abcd',
    })) panel.style.setProperty(name, value);
    const hosted = {
      surface: 'rgb(18, 52, 86)', shadow: true, calendar: 'rgb(52, 86, 120)',
      endpoint: 'rgb(103, 137, 171)', endpointInk: 'rgb(120, 154, 188)',
      rangeInk: 'rgb(137, 171, 205)',
    };
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: hosted, designLanguageDark: hosted, shadcnLight: hosted, shadcnDark: hosted,
    });
    const shadows = readPresetStyles(() => getComputedStyle(panel).boxShadow);
    expect(shadows.shadcnLight).toBe(shadows.designLanguageLight);
    expect(shadows.shadcnDark).toBe(shadows.designLanguageDark);
    expect(readPresetStyles(readCalendar).shadcnDark).toMatchObject({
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
    expect([paint.shadcnLight, paint.shadcnDark]).toEqual([
      { font: 'ui-sans-serif, system-ui, sans-serif', range: 'oklch(0.97 0 0)', icons: ['oklch(0.556 0 0)', 'oklch(0.556 0 0)'] },
      { font: 'ui-sans-serif, system-ui, sans-serif', range: 'oklch(0.269 0 0)', icons: ['oklch(0.708 0 0)', 'oklch(0.708 0 0)'] },
    ]);

    canvasElement.style.setProperty('--n400', '#123456');
    range.closest<HTMLElement>('.date-range-picker-dropdown')!.style.setProperty('--text-typeface', 'Georgia, serif');
    const hosted = readPresetStyles(() => ({ font: getComputedStyle(day).fontFamily, icons: ink() })).shadcnDark;
    expect(hosted).toEqual({ font: 'Georgia, serif', icons: ['rgb(18, 52, 86)', 'rgb(18, 52, 86)'] });
  },
};
