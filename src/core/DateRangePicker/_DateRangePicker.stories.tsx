import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { readPresetStyles } from "@test-utils/storybook-preset-styles";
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
