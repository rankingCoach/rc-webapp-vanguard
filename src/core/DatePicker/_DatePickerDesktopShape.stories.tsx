import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { resolveVanguardConfig } from '../../vanguard-config/vanguard-config';
import { VanguardConfigContext } from '../../vanguard-config/vanguard-config-context';
import { DateRangePicker } from '../DateRangePicker/DateRangePicker';
import { VanguardThemeProvider } from '../VanguardThemeProvider/VanguardThemeProvider';
import { DatePicker } from './DatePicker';

const meta = { title: 'Vanguard/DatePicker/Desktop shape', component: DatePicker } satisfies Meta<typeof DatePicker>;
export default meta;
type Story = StoryObj<typeof DatePicker>;

const start = new Date(2026, 3, 10);
const defaultLookHostless = () => {
  const restoreTheme = withoutStorybookTheme();
  const prior = document.body.getAttribute('data-design-language');
  document.body.setAttribute('data-design-language', 'default');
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
    expect(styles.defaultLookLight).toEqual({
      paper: [250, '0px', '1px', '8px', 'oklch(1 0 0)'], calendar: ['12px', '14px', '20px'], day: [32, 32],
    });
    expect(styles.defaultLookDark).toEqual({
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
      expect(restored.defaultLookLight).toEqual(previous);
      expect(restored.defaultLookDark).toEqual(previous);
    } finally {
      paper.style.removeProperty('--text-typeface');
      paper.style.removeProperty('--vgk-date-picker-calendar-caption-scale');
    }
  },
};

const calendarWithClassicOverride = (declarations: string): Story => ({
  beforeEach: defaultLookHostless,
  args: {
    locale: 'en_US',
    value: new Date(2026, 4, 15).getTime(),
    minDate: new Date(2026, 0, 1).getTime(),
    maxDate: new Date(2031, 11, 31).getTime(),
  },
  render: (args) => <div style={{ width: 360 }}><DatePicker {...args} /></div>,
  play: async ({ canvasElement }) => {
    const { dialog, paper, calendar } = await openPicker(canvasElement);
    const fields = within(dialog);
    const style = document.createElement('style');
    style.textContent = `
      @layer vanguard.defaults, vanguard.preset, vanguard.config;
      @layer vanguard.config { [data-calendar-classic-override] { ${declarations} } }
    `;
    document.head.append(style);
    dialog.setAttribute('data-calendar-classic-override', '');
    try {
      await waitFor(() => expect(getComputedStyle(paper).opacity).toBe('1'));
      const withYearView = fields.getByRole('button', { name: /switch to year view/i });
      const expectInside = (child: Element, parent: Element) => {
        const inner = child.getBoundingClientRect();
        const outer = parent.getBoundingClientRect();
        expect(inner.left).toBeGreaterThanOrEqual(outer.left - 0.5);
        expect(inner.right).toBeLessThanOrEqual(outer.right + 0.5);
        expect(inner.top).toBeGreaterThanOrEqual(outer.top - 0.5);
        expect(inner.bottom).toBeLessThanOrEqual(outer.bottom + 0.5);
      };
      for (const control of [withYearView, fields.getByRole('button', { name: /next month/i }), fields.getByRole('button', { name: /previous month/i })]) {
        expectInside(control, calendar);
      }
      const lastWeek = calendar.querySelector('.MuiDayCalendar-weekContainer:last-child')!;
      expectInside(lastWeek, calendar);

      await userEvent.click(withYearView);
      const yearGrid = await fields.findByRole('radiogroup');
      const years = within(yearGrid).getAllByRole('button');
      const [first, second, third, below, fifth, sixth] = years;
      expect(years).toHaveLength(6);
      for (const year of years) {
        expectInside(year, yearGrid);
        expectInside(year, calendar);
      }
      const point = (year: HTMLElement) => year.getBoundingClientRect();
      const firstBox = point(first);
      for (const [upper, lower] of [[first, below], [second, fifth], [third, sixth]]) {
        expect(point(upper).top).toBeCloseTo(firstBox.top, 0);
        expect(point(lower).top).toBeGreaterThan(firstBox.top);
        expect(point(lower).left).toBeCloseTo(point(upper).left, 0);
      }
      await waitFor(() => expect(first).toHaveFocus());
      await userEvent.keyboard('{ArrowDown}');
      await waitFor(() => expect(below).toHaveFocus());
    } finally {
      dialog.removeAttribute('data-calendar-classic-override');
      style.remove();
      await userEvent.keyboard('{Escape}');
    }
  },
});

export const ClassicYearCellWidthAlone = calendarWithClassicOverride('--vgk-date-picker-calendar-year-cell-width: 72px;');
export const ClassicYearGridWidthAlone = calendarWithClassicOverride('--vgk-date-picker-calendar-year-grid-width: 320px;');
export const ClassicYearWidthsTogether = calendarWithClassicOverride(`
  --vgk-date-picker-calendar-year-cell-width: 72px;
  --vgk-date-picker-calendar-year-grid-width: 320px;
`);
export const NarrowYearCellsKeepThreeColumns = calendarWithClassicOverride('--vgk-date-picker-calendar-year-cell-width: 32px;');
export const ClassicCalendarHeaderPaddingAlone = calendarWithClassicOverride('--vgk-date-picker-calendar-header-padding-inline: 24px 12px;');
export const ClassicCalendarMaxHeightAlone = calendarWithClassicOverride('--vgk-date-picker-calendar-max-height: 336px;');

export const RestoreLegacyCalendarDimensions: Story = {
  beforeEach: defaultLookHostless,
  args: { locale: 'en_US', value: start.getTime() },
  render: (args) => <div style={{ width: 360 }}><DatePicker {...args} /></div>,
  play: async ({ canvasElement }) => {
    const { dialog, calendar } = await openPicker(canvasElement);
    const fields = within(dialog);
    const header = calendar.querySelector('.MuiPickersCalendarHeader-root')!;
    const style = document.createElement('style');
    style.textContent = `
      @layer vanguard.defaults, vanguard.preset, vanguard.config;
      @layer vanguard.config {
        [data-calendar-dimensions-config] {
          --vgk-date-picker-calendar-min-width: 320px;
          --vgk-date-picker-calendar-max-height: 336px;
          --vgk-date-picker-calendar-header-padding-inline: 24px 12px;
          --vgk-date-picker-calendar-year-cell-width: 72px;
        }
        [data-calendar-dimensions-config='wide-years'] {
          --vgk-date-picker-calendar-year-grid-width: 320px;
        }
        [data-calendar-dimensions-config='custom'] {
          --vgk-date-picker-calendar-max-height: 340px;
          --vgk-date-picker-calendar-header-padding-inline: 8px 10px;
          --vgk-date-picker-calendar-year-grid-width: 280px;
          --vgk-date-picker-calendar-year-cell-width: 64px;
        }
      }
    `;
    document.head.append(style);
    dialog.setAttribute('data-calendar-dimensions-config', 'compact-years');
    try {
      expect(getComputedStyle(calendar).maxHeight).toBe('336px');
      const { paddingInlineStart, paddingInlineEnd } = getComputedStyle(header);
      expect([paddingInlineStart, paddingInlineEnd]).toEqual(['24px', '12px']);

      await userEvent.click(fields.getByRole('button', { name: /switch to year view/i }));
      const yearGrid = await fields.findByRole('radiogroup');
      const year = fields.getByRole('button', { name: '2026' });
      expect(getComputedStyle(year).width).toBe('72px');

      dialog.setAttribute('data-calendar-dimensions-config', 'wide-years');
      expect(getComputedStyle(yearGrid).width).toBe('320px');

      dialog.setAttribute('data-calendar-dimensions-config', 'custom');
      expect(getComputedStyle(calendar).maxHeight).toBe('340px');
      expect(getComputedStyle(header).paddingInline).toBe('8px 10px');
      expect(getComputedStyle(yearGrid).width).toBe('280px');
      expect(getComputedStyle(year).width).toBe('64px');
    } finally {
      dialog.removeAttribute('data-calendar-dimensions-config');
      style.remove();
      await userEvent.keyboard('{Escape}');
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

export const RestoreLegacySlideLayout: Story = {
  beforeEach: defaultLookHostless,
  args: { locale: 'en_US', value: start.getTime() },
  render: (args) => (
    <VanguardThemeProvider config={{
      preset: 'default',
      behaviour: { 'datePicker.calendarSlideLayout': 'stacked' },
    }}>
      <DatePicker {...args} />
    </VanguardThemeProvider>
  ),
  play: async ({ canvasElement }) => {
    const { dialog, calendar } = await openPicker(canvasElement);
    const slide = calendar.querySelector('.MuiDayCalendar-slideTransition')!;
    const month = slide.querySelector('.MuiDayCalendar-monthContainer')!;
    const { display, minHeight, overflowX, overflowClipMargin } = getComputedStyle(slide);
    expect([display, minHeight, overflowX, overflowClipMargin]).toEqual(['block', '240px', 'hidden', '0px']);
    const { position, top, right, left, overflow } = getComputedStyle(month);
    expect([position, top, right, left, overflow]).toEqual(['absolute', '0px', '0px', '0px', 'hidden']);

    const fields = within(dialog);
    await userEvent.click(fields.getByRole('button', { name: /next month/i }));
    await waitFor(() => {
      expect(calendar.querySelectorAll('.MuiDayCalendar-monthContainer')).toHaveLength(1);
      expect(calendar.querySelector('.MuiPickersCalendarHeader-label')).toHaveTextContent('May 2026');
    });
    await userEvent.keyboard('{Escape}');
  },
};
