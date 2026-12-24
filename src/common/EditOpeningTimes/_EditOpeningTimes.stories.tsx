import type { OpeningHoursDayType } from '@common/OpeningTimes/OpeningTimes';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { type ReactElement, useEffect, useState } from 'react';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import { EditOpeningTimes } from './EditOpeningTimes';

const meta = {
  title: 'Vanguard/EditOpeningTimes',
  component: EditOpeningTimes,
  args: { alwaysOpen: false, days: [], showAmPm: false },
  decorators: [
    (Story, { parameters }) => (
      <VanguardThemeProvider config={{ preset: parameters.defaultLook ? 'default' : 'classic', ownSwitch: true }}>
        <Story />
      </VanguardThemeProvider>
    ),
  ],
} satisfies Meta<typeof EditOpeningTimes>;
export default meta;

type Story = StoryObj<typeof meta>;

const day = (dayOfWeek: string, from = '', to = ''): OpeningHoursDayType => ({
  dayOfWeek,
  open: from !== '' || dayOfWeek === 'mon',
  openAllDay: false,
  intervals: [{ from, to }],
});

const WEEK: OpeningHoursDayType[] = [
  day('mon'),
  { ...day('tue'), open: false },
  day('wed', '08:00', '18:00'),
  { ...day('thu'), open: false },
  day('fri', '08:00', '14:00'),
  { ...day('sat'), open: false },
  { ...day('sun'), open: false },
];

const inBox = (width: number) => (Story: () => ReactElement) => (
  <div
    style={{
      width,
      maxWidth: '100%',
      padding: 16,
      background: 'var(--fn-bg-surface, Canvas)',
      boxSizing: 'border-box',
    }}
  >
    <Story />
  </div>
);

/** In the chat's opening-hours widget (560px): each day's controls stack under its name, nothing past the widget's edge. */
export const InChatWidget: Story = {
  args: { alwaysOpen: false, days: WEEK, showAmPm: false, onAlwaysOpenChange: () => {} },
  decorators: [inBox(560)],
  play: async ({ canvasElement }) => {
    const form = canvasElement.querySelector<HTMLElement>("[data-testid='business-profile-edit-ot']");
    const wednesday = canvasElement.querySelector<HTMLElement>("[data-testid='business-profile-edit-ot-day-wed']");
    // The time pickers only: a switch's hidden input is wider than the switch on purpose.
    const timeFieldsPastTheEdge = Array.from(canvasElement.querySelectorAll<HTMLElement>("[role='combobox']")).filter(
      (input) => input.getBoundingClientRect().right > (form?.getBoundingClientRect().right ?? 0) + 1,
    );
    await expect(wednesday && getComputedStyle(wednesday).flexDirection).toBe('column');
    await expect(timeFieldsPastTheEdge).toHaveLength(0);
  },
};

/** In a wide dialog: a closed day stays one row, an open day with hours filled in adds just the From–To row. */
export const InWideDialog: Story = {
  args: { alwaysOpen: false, days: WEEK, showAmPm: false, onAlwaysOpenChange: () => {} },
  decorators: [inBox(960)],
  play: async ({ canvasElement }) => {
    await expectClassicPaint(within(canvasElement).getByTestId('business-profile-edit-ot'), 'week');
  },
};

/** The fullscreen editor keeps bounded time fields and the add action inline, even with AM/PM labels. */
export const Fullscreen: Story = {
  args: {
    alwaysOpen: false,
    days: ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].map((dayOfWeek) =>
      dayOfWeek === 'mon' ? day('mon', '00:00', '06:30') : { ...day(dayOfWeek), open: false },
    ),
    showAmPm: true,
    onAlwaysOpenChange: () => {},
  },
  decorators: [inBox(1280)],
  play: async ({ canvasElement }) => {
    const monday = canvasElement.querySelector<HTMLElement>("[data-testid='business-profile-edit-ot-day-mon']")!;
    const sunday = canvasElement.querySelector<HTMLElement>("[data-testid='business-profile-edit-ot-day-sun']")!;
    const mondayControls = within(monday);
    const fields = Array.from(monday.querySelectorAll<HTMLElement>("[role='combobox']"));
    const addHours = mondayControls.getByRole('button', { name: 'Add hours' });
    // A closed day is a single row: label + switch, no hours block beneath it.
    await expect(sunday.getBoundingClientRect().height).toBeLessThanOrEqual(72);
    // From/To have no max-width cap any more — in a wide dialog they fill the remaining row width next to
    // the fixed "+" action, instead of sitting narrow with empty space past them.
    await expect(fields[0].getBoundingClientRect().width).toBeGreaterThan(300);
    // The add icon sits at the end of the From–To row, not on a row of its own.
    await expect(Math.abs(addHours.getBoundingClientRect().top - fields[0].getBoundingClientRect().top)).toBeLessThan(
      24,
    );
  },
};

const WeekLoadedAfterMount = () => {
  const [days, setDays] = useState(WEEK.map((weekDay) => ({ ...weekDay, open: false })));
  useEffect(() => setDays(WEEK), []);
  return <EditOpeningTimes alwaysOpen={false} days={days} showAmPm={false} onAlwaysOpenChange={() => {}} />;
};

/** The chat widget fills the week in after it mounts: the open days still show their hours, no blank space. */
export const WeekLoadedLater: Story = {
  render: () => <WeekLoadedAfterMount />,
  decorators: [inBox(560)],
  play: async ({ canvasElement }) => {
    const timeFields = (dayOfWeek: string) =>
      canvasElement.querySelectorAll(`[data-testid='business-profile-edit-ot-day-${dayOfWeek}'] [role='combobox']`);
    await expect(timeFields('wed').length).toBeGreaterThan(0);
    await expect(timeFields('tue')).toHaveLength(0);
  },
};

const NO_HOURS_YET: OpeningHoursDayType[] = WEEK.map((weekDay) => ({ ...weekDay, open: true, intervals: [] }));

/** A location with no opening hours stored: every day comes in open without hours and still shows From/To to fill in. */
export const NoHoursYet: Story = {
  args: { alwaysOpen: false, days: NO_HOURS_YET, showAmPm: false, onAlwaysOpenChange: () => {} },
  decorators: [inBox(560)],
  play: async ({ canvasElement }) => {
    const daysWithoutFields = NO_HOURS_YET.filter(
      ({ dayOfWeek }) =>
        canvasElement.querySelectorAll(`[data-testid='business-profile-edit-ot-day-${dayOfWeek}'] [role='combobox']`)
          .length !== 2,
    );
    await expect(daysWithoutFields).toHaveLength(0);
  },
};

// Simulate the host accepting requests in memory. Prefill uses this fixture's known modal hours.
const EditorOnItsState = ({ allowCopyHours }: { allowCopyHours?: boolean }) => {
  const [days, setDays] = useState(WEEK);

  const updateDay = (name: string, patch: Partial<OpeningHoursDayType>) => {
    setDays((current) => current.map((item) => (item.dayOfWeek === name ? { ...item, ...patch } : item)));
  };

  return (
    <EditOpeningTimes
      alwaysOpen={false}
      days={days}
      showAmPm={false}
      allowCopyHours={allowCopyHours}
      onDayOpenChange={(name, open) =>
        updateDay(name, {
          open,
          openAllDay: false,
          intervals: open ? [{ from: '08:00', to: '18:00' }] : [],
        })
      }
      onDayAllDayChange={(name, openAllDay) => updateDay(name, { openAllDay })}
      onIntervalsChange={(name, intervals) => updateDay(name, { intervals })}
      onCopyHours={(source, targets) => {
        setDays((current) => {
          const selectedDay = current.find(({ dayOfWeek }) => dayOfWeek === source);
          return selectedDay
            ? current.map((item) =>
                targets.includes(item.dayOfWeek)
                  ? { ...item, open: true, openAllDay: selectedDay.openAllDay, intervals: selectedDay.intervals }
                  : item,
              )
            : current;
        });
      }}
    />
  );
};

/** A day that opens takes the hours most other open days have, pre-filled instead of an empty row. */
export const DayOpensWithMostCommonHours: Story = {
  render: () => <EditorOnItsState />,
  decorators: [inBox(560)],
  play: async ({ canvasElement }) => {
    const dayRow = (dayOfWeek: string) =>
      within(canvasElement.querySelector<HTMLElement>(`[data-testid='business-profile-edit-ot-day-${dayOfWeek}']`)!);
    const times = (dayOfWeek: string) =>
      Array.from(
        canvasElement.querySelectorAll(`[data-testid='business-profile-edit-ot-day-${dayOfWeek}'] [role='combobox']`),
      ).map((picker) => picker.textContent);

    await userEvent.click(dayRow('tue').getByRole('checkbox', { name: /closed/i }));
    await waitFor(() => expect(times('tue')).toEqual(['08:00', '18:00']));
    // "Copy to…" is opt-in: the default (chat widget) editor has none.
    await expect(dayRow('fri').queryByRole('button', { name: /copy to/i })).toBeNull();
  },
};

/** With `allowCopyHours` (settings modal, onboarding): "Copy to…" puts a day's hours on the days picked. */
export const CopyHours: Story = {
  render: () => <EditorOnItsState allowCopyHours />,
  decorators: [inBox(560)],
  play: async ({ canvasElement }) => {
    const dayRow = (dayOfWeek: string) =>
      within(canvasElement.querySelector<HTMLElement>(`[data-testid='business-profile-edit-ot-day-${dayOfWeek}']`)!);
    const times = (dayOfWeek: string) =>
      Array.from(
        canvasElement.querySelectorAll(`[data-testid='business-profile-edit-ot-day-${dayOfWeek}'] [role='combobox']`),
      ).map((picker) => picker.textContent);

    await userEvent.click(dayRow('fri').getByRole('button', { name: /copy to/i }));
    await expect(dayRow('fri').getByRole('button', { name: 'Apply' })).toBeDisabled();
    await userEvent.click(dayRow('fri').getByRole('button', { name: 'All other days' }));
    await expect(times('wed')).toEqual(['08:00', '18:00']);
    await userEvent.click(dayRow('fri').getByRole('button', { name: 'Cancel' }));
    await expect(times('wed')).toEqual(['08:00', '18:00']);
    await expect(dayRow('fri').getByRole('button', { name: /copy to/i })).toHaveFocus();
    await userEvent.click(dayRow('fri').getByRole('button', { name: /copy to/i }));
    await userEvent.click(dayRow('fri').getByRole('checkbox', { name: 'Sunday' }));
    await userEvent.click(dayRow('fri').getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(times('sun')).toEqual(['08:00', '14:00']));
    await expect(times('wed')).toEqual(['08:00', '18:00']);
    await userEvent.click(dayRow('fri').getByRole('button', { name: /copy to/i }));
    await userEvent.click(dayRow('fri').getByRole('button', { name: 'All other days' }));
    await userEvent.click(dayRow('fri').getByRole('button', { name: 'Apply' }));
    await expect(dayRow('fri').queryByRole('button', { name: 'Weekdays' })).toBeNull();
    await waitFor(() => expect(times('mon')).toEqual(['08:00', '14:00']));
    const form = canvasElement.querySelector<HTMLElement>("[data-testid='business-profile-edit-ot']")!;
    const fieldsPastTheEdge = Array.from(form.querySelectorAll<HTMLElement>("[role='combobox']")).filter(
      (field) => field.getBoundingClientRect().right > form.getBoundingClientRect().right + 1,
    );
    await expect(fieldsPastTheEdge).toHaveLength(0);
  },
};

export const CopyHoursOnPhone: Story = {
  ...CopyHours,
  decorators: [inBox(360)],
};

/** The add ("+") icon sits at the end of the From–To row; a second interval gets its own remove ("−") icon there. */
export const AddAndRemoveHours: Story = {
  render: () => <EditorOnItsState />,
  decorators: [inBox(560)],
  play: async ({ canvasElement }) => {
    // Wednesday has a complete interval already (08:00–18:00): the add icon only offers a second slot once the first is filled in.
    const wednesday = within(
      canvasElement.querySelector<HTMLElement>("[data-testid='business-profile-edit-ot-day-wed']")!,
    );
    const fields = () =>
      canvasElement.querySelectorAll(`[data-testid='business-profile-edit-ot-day-wed'] [role='combobox']`);

    await expect(fields()).toHaveLength(2);
    await expect(wednesday.queryByRole('button', { name: 'Remove hours' })).toBeNull();

    await userEvent.click(wednesday.getByRole('button', { name: 'Add hours' }));
    await waitFor(() => expect(fields()).toHaveLength(4));
    await expect(wednesday.queryByRole('button', { name: 'Add hours' })).toBeNull();

    await userEvent.click(wednesday.getByRole('button', { name: 'Remove hours' }));
    await waitFor(() => expect(fields()).toHaveLength(2));
    await expect(wednesday.getByRole('button', { name: 'Add hours' })).toBeTruthy();
  },
};

export const OnPhone: Story = {
  ...AddAndRemoveHours,
  decorators: [inBox(360)],
};

/** The "24h" chip sits next to the Open switch, only on an open day; checking it hides the From/To row. */
export const AllDayChip: Story = {
  render: () => <EditorOnItsState />,
  decorators: [inBox(560)],
  play: async ({ canvasElement }) => {
    const monday = within(
      canvasElement.querySelector<HTMLElement>("[data-testid='business-profile-edit-ot-day-mon']")!,
    );
    const tuesday = within(
      canvasElement.querySelector<HTMLElement>("[data-testid='business-profile-edit-ot-day-tue']")!,
    );
    const timeFields = () =>
      canvasElement.querySelectorAll("[data-testid='business-profile-edit-ot-day-mon'] [role='combobox']");

    // Closed day: no chip (nothing to toggle all-day on).
    await expect(tuesday.queryByRole('button', { name: '24h' })).toBeNull();

    const chip = monday.getByRole('button', { name: '24h' });
    await expect(chip).toHaveAttribute('aria-pressed', 'false');
    await expect(timeFields().length).toBeGreaterThan(0);

    await userEvent.click(chip);
    await waitFor(() => expect(timeFields()).toHaveLength(0));
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    await expectClassicPaint(chip, 'pressed chip');
  },
};

/** The Open switch ends at the same right edge on every day, whether or not that day shows the 24h chip beside it. */
export const SwitchStaysInTheSameColumn: Story = {
  args: { alwaysOpen: false, days: WEEK, showAmPm: false, onAlwaysOpenChange: () => {} },
  decorators: [inBox(560)],
  play: async ({ canvasElement }) => {
    const switchRight = (dayOfWeek: string) =>
      within(canvasElement.querySelector<HTMLElement>(`[data-testid='business-profile-edit-ot-day-${dayOfWeek}']`)!)
        .getByRole('checkbox')
        .getBoundingClientRect().right;

    // Monday is open (chip + switch); Tuesday is closed (switch only) — same right edge either way.
    await expect(Math.abs(switchRight('mon') - switchRight('tue'))).toBeLessThan(1);
  },
};

export const WithExistingNotes: Story = {
  ...InChatWidget,
  args: { ...InChatWidget.args, openingHoursNotes: 'Closed on national holidays.' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const notes = canvas.getByDisplayValue('Closed on national holidays.');
    await expect(notes).toBeVisible();
    const textarea = notes.closest<HTMLElement>('[data-slot="textarea"]')!;
    const spacing = textarea.parentElement!;
    // rc placed $x1 on the Textarea root. The host field slot now receives the same inset from its wrapper.
    await expect(textarea.tagName).toBe('DIV');
    await expect(getComputedStyle(spacing).marginTop).toBe('8px');
    await expect(textarea.getBoundingClientRect().top).toBe(spacing.getBoundingClientRect().top);
    await userEvent.click(canvas.getByRole('button', { name: 'Additional information regarding opening times' }));
    await expect(
      canvas.getByRole('button', { name: 'Additional information regarding opening times' }),
    ).toHaveAttribute('aria-expanded', 'false');
  },
};

export const DefaultCopyHours: Story = {
  ...CopyHours,
  globals: { theme: 'dark' },
  parameters: { defaultLook: true },
};
