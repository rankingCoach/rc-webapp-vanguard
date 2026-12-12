import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { resolveVanguardConfig } from '../../vanguard-config/vanguard-config';
import { VanguardConfigContext } from '../../vanguard-config/vanguard-config-context';
import { DateRangePicker } from '../DateRangePicker/DateRangePicker';
import { DatePicker } from './DatePicker';

const meta = { title: 'Vanguard/DatePicker/Desktop shape', component: DatePicker } satisfies Meta<typeof DatePicker>;
export default meta;
type Story = StoryObj<typeof DatePicker>;

const start = new Date(2026, 3, 10);
const defaultLookHostless = () => {
  const restoreTheme = withoutStorybookTheme();
  const prior = document.body.getAttribute('data-design-language');
  document.body.setAttribute('data-design-language', 'shadcn');
  return () => {
    if (prior === null) document.body.removeAttribute('data-design-language');
    else document.body.setAttribute('data-design-language', prior);
    restoreTheme();
  };
};
const openPicker = async (canvasElement: HTMLElement) => {
  await userEvent.click(within(canvasElement).getByRole('group'));
  const dialog = await within(document.body).findByRole('dialog');
  const paper = dialog.querySelector<HTMLElement>('.MuiPickersPopper-paper')!;
  return { dialog, paper, calendar: paper.querySelector<HTMLElement>('[data-slot=date-calendar]')! };
};

export const CompactDesktopCalendar: Story = {
  beforeEach: defaultLookHostless,
  args: { locale: 'en_US', value: start.getTime() },
  render: (args) => <div style={{ width: 360 }}><DatePicker {...args} /></div>,
  play: async ({ canvasElement }) => {
    const { dialog, paper, calendar } = await openPicker(canvasElement);
    const fields = within(dialog);
    const month = calendar.querySelector('.MuiPickersCalendarHeader-label')!;
    const day = fields.getByRole('gridcell', { selected: true });
    const read = () => {
      const panel = getComputedStyle(paper);
      const caption = getComputedStyle(month);
      return {
        paper: [paper.offsetWidth, panel.padding, panel.borderTopWidth, panel.borderRadius, panel.backgroundColor],
        calendar: [getComputedStyle(calendar).padding, caption.fontSize, caption.lineHeight],
        day: [day.offsetWidth, day.offsetHeight],
      };
    };
    const styles = readPresetStyles(read);
    expect(styles.shadcnLight).toEqual({
      paper: [250, '0px', '1px', '8px', 'oklch(1 0 0)'], calendar: ['12px', '14px', '20px'], day: [32, 32],
    });
    expect(styles.shadcnDark).toEqual({
      paper: [250, '0px', '1px', '8px', 'oklch(0.205 0 0)'], calendar: ['12px', '14px', '20px'], day: [32, 32],
    });
    for (const style of [styles.designLanguageLight, styles.designLanguageDark]) {
      expect(style.calendar).toEqual(['0px', '16px', '24px']);
      expect(style.day).toEqual([36, 36]);
    }

    paper.style.setProperty('--text-typeface', 'Georgia');
    expect(getComputedStyle(month).fontFamily).toBe('Georgia');

    const previousShape = {
      '--vgk-date-range-picker-panel-padding': '16px',
      '--vgk-date-range-picker-calendar-padding': '0px',
      '--vgk-date-picker-calendar-min-width': '320px',
      '--vgk-date-picker-calendar-height': '336px',
      '--vgk-date-picker-calendar-day-gutter': '2px',
      '--vgk-date-picker-calendar-caption-scale': '16px/24px',
    };
    for (const [name, value] of Object.entries(previousShape)) paper.style.setProperty(name, value);
    try {
      expect([paper.offsetWidth, paper.offsetHeight]).toEqual([354, 370]);
      expect(read().calendar).toEqual(['0px', '16px', '24px']);
      expect(getComputedStyle(day).marginInline).toBe('2px');
    } finally {
      for (const name of Object.keys(previousShape)) paper.style.removeProperty(name);
      paper.style.removeProperty('--text-typeface');
    }

    // May 2026 occupies six weeks. The last row must fit even during the slide.
    await userEvent.click(fields.getByRole('button', { name: /next month/i }));
    await waitFor(() => {
      const weeks = calendar.querySelector('.MuiDayCalendar-monthContainer:last-child')!;
      expect(weeks.children).toHaveLength(6);
      expect(weeks.getBoundingClientRect().bottom).toBeLessThan(calendar.getBoundingClientRect().bottom);
    });

    await userEvent.click(fields.getByRole('button', { name: /switch to year view/i }));
    const yearGrid = await fields.findByRole('radiogroup');
    await waitFor(() => expect(fields.getByRole('button', { name: '2026' })).toHaveFocus());
    expect(yearGrid.scrollWidth).toBe(yearGrid.clientWidth);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
  },
};

export const RestoreLegacyCaptionFont: Story = {
  beforeEach: defaultLookHostless,
  args: { locale: 'en_US', value: start.getTime() },
  render: (args) => (
    <VanguardConfigContext.Provider value={resolveVanguardConfig({
      preset: 'default',
      behaviour: { 'datePicker.legacyCaptionFont': true },
    })}>
      <DatePicker {...args} />
    </VanguardConfigContext.Provider>
  ),
  play: async ({ canvasElement }) => {
    const { paper, calendar } = await openPicker(canvasElement);
    const month = calendar.querySelector('.MuiPickersCalendarHeader-label')!;
    const read = () => {
      const { fontSize, lineHeight, fontWeight, fontFamily } = getComputedStyle(month);
      return [fontSize, lineHeight, fontWeight, fontFamily];
    };
    const previous = readPresetStyles(read).designLanguageLight;
    paper.style.setProperty('--text-typeface', 'Georgia');
    paper.style.setProperty('--vgk-date-picker-calendar-caption-scale', '16px/24px');
    try {
      const restored = readPresetStyles(read);
      expect(restored.shadcnLight).toEqual(previous);
      expect(restored.shadcnDark).toEqual(previous);
    } finally {
      paper.style.removeProperty('--text-typeface');
      paper.style.removeProperty('--vgk-date-picker-calendar-caption-scale');
    }
  },
};

export const SharedPanelOverrides: Story = {
  beforeEach: defaultLookHostless,
  render: () => (
    <div style={{ width: 400 }}>
      <DatePicker locale="en_US" value={start.getTime()} />
      <DateRangePicker testId="shared-calendar" startDate={start} endDate={new Date(2026, 3, 14)} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const variables = {
      '--vgk-date-range-picker-panel-radius': '5px',
      '--vgk-date-range-picker-panel-border-width': '2px',
      '--vgk-date-range-picker-panel-padding': '7px',
      '--vgk-date-range-picker-calendar-padding': '3px',
    };
    const assertOverride = (paper: Element, calendar: Element) => {
      const { borderRadius, borderTopWidth, padding } = getComputedStyle(paper);
      expect([borderRadius, borderTopWidth, padding, getComputedStyle(calendar).padding]).toEqual([
        '5px', '2px', '7px', '3px',
      ]);
    };
    const body = document.body;
    const before = Object.keys(variables).map((name) => [name, body.style.getPropertyValue(name), body.style.getPropertyPriority(name)] as const);
    for (const [name, value] of Object.entries(variables)) body.style.setProperty(name, value);
    try {
      const single = await openPicker(canvasElement);
      assertOverride(single.paper, single.calendar);

      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(single.dialog).not.toBeInTheDocument());
      await userEvent.click(within(canvasElement).getByTestId('shared-calendar-left-reference-container'));
      const range = await waitFor(() => {
        const panel = body.querySelector('.date-range-picker-dropdown');
        expect(panel?.querySelector('.rdrMonths')).toBeTruthy();
        return panel!;
      });
      assertOverride(range, range.querySelector('.rdrMonths')!);
    } finally {
      for (const [name, value, priority] of before) {
        if (value) body.style.setProperty(name, value, priority);
        else body.style.removeProperty(name);
      }
    }
  },
};

export const GrowingCalendarFitsViewport: Story = {
  beforeEach: defaultLookHostless,
  args: { locale: 'en_US', value: start.getTime() },
  render: (args) => (
    <div style={{ position: 'fixed', top: 350, left: 80, width: 360 }}>
      <DatePicker {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const { page } = await import('vitest/browser');
    const previous = { width: window.innerWidth, height: window.innerHeight };
    try {
      await page.viewport(900, 700);
      const { dialog, paper, calendar } = await openPicker(canvasElement);
      const fields = within(dialog);
      await waitFor(() => {
        expect(getComputedStyle(paper).opacity).toBe('1');
        expect(dialog).toHaveAttribute('data-popper-placement', 'bottom-end');
        expect(paper.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
      });
      const aprilHeight = paper.offsetHeight;

      await userEvent.click(fields.getByRole('button', { name: /next month/i }));
      await waitFor(() => {
        const weeks = calendar.querySelector('.MuiDayCalendar-monthContainer:last-child')!;
        expect(weeks.children).toHaveLength(6);
        expect(paper.offsetHeight).toBeGreaterThan(aprilHeight);
        const bounds = paper.getBoundingClientRect();
        expect(bounds.top).toBeGreaterThanOrEqual(0);
        expect(bounds.bottom).toBeLessThanOrEqual(window.innerHeight);
        expect(dialog).toHaveAttribute('data-popper-placement', 'top-end');
      });

      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(dialog).not.toBeInTheDocument());
    } finally {
      await page.viewport(previous.width, previous.height);
    }
  },
};
