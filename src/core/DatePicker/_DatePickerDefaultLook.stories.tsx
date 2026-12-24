import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { DatePicker } from './DatePicker';

const meta = { title: 'Vanguard/DatePicker/Default Look', component: DatePicker } satisfies Meta<typeof DatePicker>;
export default meta;
type Story = StoryObj<typeof DatePicker>;

const setLook = (look: '' | 'default') => () => {
  const previous = document.body.getAttribute('data-design-language');
  document.body.setAttribute('data-design-language', look);
  return () => {
    if (previous === null) document.body.removeAttribute('data-design-language');
    else document.body.setAttribute('data-design-language', previous);
  };
};

export const DarkPopup: Story = {
  args: { locale: 'en_US', value: new Date(2024, 2, 15).getTime() },
  globals: { theme: 'dark' },
  beforeEach: setLook('default'),
  render: (props) => (
    <>
      <DatePicker {...props} />
      <span data-testid="popup-theme" style={{
        backgroundColor: 'var(--fn-bg-surface, var(--vgk-role-surface))',
        color: 'var(--fn-fg, var(--vgk-role-fg))',
      }} />
      <span data-testid="calendar-day-ink" style={{ color: 'var(--vgk-date-calendar-day-ink)' }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('group'));
    const dialog = await within(document.body).findByRole('dialog');
    const paper = dialog.querySelector('.MuiPickersPopper-paper')!;
    const date = paper.querySelector('.MuiPickersDay-root[aria-selected="false"]:not(:disabled)')!;
    const expected = getComputedStyle(canvas.getByTestId('popup-theme'));
    expect(canvasElement.contains(paper)).toBe(false);
    expect(getComputedStyle(paper).colorScheme).toBe('dark');
    expect(getComputedStyle(paper).backgroundColor).toBe(expected.backgroundColor);
    expect(getComputedStyle(paper).color).toBe(expected.color);
    expect(getComputedStyle(date).color).toBe(getComputedStyle(canvas.getByTestId('calendar-day-ink')).color);
  },
};

const legacyPopup = (theme: 'light' | 'dark'): Story => ({
  args: { locale: 'en_US', value: new Date(2026, 11, 12).getTime() },
  globals: { theme },
  beforeEach: setLook(''),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('group'));
    const dialog = await within(document.body).findByRole('dialog');
    const paper = dialog.querySelector<HTMLElement>('.MuiPickersPopper-paper')!;
    const ink = (selector: string) => getComputedStyle(paper.querySelector(selector)!).color;
    paper.style.setProperty('--fn-bg-surface', '#18212f');

    expect({
      scheme: getComputedStyle(paper).colorScheme,
      background: getComputedStyle(paper).backgroundColor,
      paperInk: getComputedStyle(paper).color,
      month: ink('.MuiPickersCalendarHeader-label'),
      weekday: ink('.MuiDayCalendar-weekDayLabel'),
      day: ink('.MuiPickersDay-root[aria-selected="false"]:not(:disabled)'),
      arrow: ink('.MuiPickersArrowSwitcher-root .MuiIconButton-root:not(:disabled)'),
    }).toEqual({
      scheme: theme,
      background: 'rgb(255, 255, 255)',
      paperInk: 'rgba(0, 0, 0, 0.87)',
      month: 'rgba(0, 0, 0, 0.87)',
      weekday: 'rgba(0, 0, 0, 0.6)',
      day: 'rgba(0, 0, 0, 0.87)',
      arrow: 'rgba(0, 0, 0, 0.54)',
    });
  },
});

export const LegacyLightPopup = legacyPopup('light');
export const LegacyDarkPopup = legacyPopup('dark');
