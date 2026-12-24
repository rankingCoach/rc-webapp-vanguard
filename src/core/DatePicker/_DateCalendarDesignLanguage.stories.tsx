import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import registry from '../../vanguard-config/knobs.registry.json';
import { DateCalendar } from './DateCalendar';
// Storybook shares one page: insert the picker sheets in packed order before the shell sheet, so a session that
// opens this story first does not flip the equal-specificity classic paper rules.
import '../_internal/InputBase/InputBase.scss';
import './DatePicker.module.scss';
import shellStyles from './DatePickerShell.module.scss';

const meta = {
  title: 'Vanguard/DatePicker/Calendar Preset',
  component: DateCalendar,
  args: { value: new Date(2026, 3, 10), disableHighlightToday: true, reduceAnimations: true },
} satisfies Meta<typeof DateCalendar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DayCells: Story = {
  beforeEach: withoutStorybookTheme,
  render: (args) => (
    <div data-testid="calendar-preset">
      <style>{'[data-testid="calendar-preset"] .MuiPickerDay-root { transition: none }'}</style>
      <DateCalendar {...args} />
      <span data-testid="focus-ring" style={{ boxShadow: 'var(--vgk-role-ring)' }} />
    </div>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const selected = canvas.getByRole('gridcell', { selected: true });
    const unselected = canvas.getByRole('gridcell', { name: '11', selected: false });
    const weekday = canvas.getAllByRole('columnheader')[0];
    const focusRing = canvas.getByTestId('focus-ring');
    unselected.focus();
    expect(unselected).toHaveFocus();
    expect(unselected.matches(':focus-visible')).toBe(true);
    const measure = () => {
      const day = getComputedStyle(selected);
      const focus = getComputedStyle(unselected);
      return {
        size: [day.width, day.height, getComputedStyle(weekday).width],
        radius: day.borderRadius,
        selection: [day.backgroundColor, day.color],
        focusFill: focus.backgroundColor,
        focusRing: focus.boxShadow === 'none' ? 'none' : focus.boxShadow === getComputedStyle(focusRing).boxShadow,
      };
    };
    const designLanguage = {
      size: ['36px', '36px', '36px'],
      radius: '18px',
      selection: ['rgb(25, 118, 210)', 'rgb(255, 255, 255)'],
      focusFill: 'rgba(25, 118, 210, 0.12)',
      focusRing: 'none',
    };
    const defaultLook = { size: ['32px', '32px', '32px'], radius: '8px', focusRing: true };
    expect(readPresetStyles(measure)).toEqual({
      designLanguageLight: designLanguage,
      designLanguageDark: designLanguage,
      defaultLookLight: { ...defaultLook, selection: ['oklch(0.205 0 0)', 'oklch(0.985 0 0)'], focusFill: 'oklch(0.97 0 0)' },
      defaultLookDark: { ...defaultLook, selection: ['oklch(0.922 0 0)', 'oklch(0.205 0 0)'], focusFill: 'oklch(0.269 0 0)' },
    });
  },
};

const dayInkCases = {
  dayInk: '.MuiPickerDay-root:not(.Mui-selected,.Mui-disabled,.MuiPickerDay-dayOutsideMonth)',
  dayOutsideInk: '.MuiPickerDay-root.MuiPickerDay-dayOutsideMonth:not(.Mui-disabled)',
  dayDisabledInk: '.MuiPickerDay-root.Mui-disabled:not(.MuiPickerDay-dayOutsideMonth)',
} as const;

const classicInks = {
  dayInk: 'rgba(0, 0, 0, 0.87)',
  dayOutsideInk: 'rgba(0, 0, 0, 0.6)',
  dayDisabledInk: 'rgba(0, 0, 0, 0.38)',
};

const restoreDayInk = (name: keyof typeof dayInkCases): Story => ({
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div className={shellStyles.desktopPaper}>
      <DateCalendar
        value={new Date(2026, 4, 15, 12)}
        minDate={new Date(2026, 4, 5)}
        showDaysOutsideCurrentMonth
        disableHighlightToday
        reduceAnimations
      />
    </div>
  ),
  play: ({ canvasElement }) => {
    const readInk = (key: keyof typeof dayInkCases) => {
      const day = canvasElement.querySelector(dayInkCases[key]);
      expect(day, key).not.toBeNull();
      return getComputedStyle(day!).color;
    };
    const { body, head } = canvasElement.ownerDocument;
    const { defaultLookLight: classic } = readPresetStyles(() => {
      const look = body.getAttribute('data-design-language')!;
      body.removeAttribute('data-design-language');
      try {
        return readInk(name);
      } finally {
        body.setAttribute('data-design-language', look);
      }
    });
    const { defaultLookLight: defaultInks } = readPresetStyles(() => ({
      dayInk: readInk('dayInk'),
      dayOutsideInk: readInk('dayOutsideInk'),
      dayDisabledInk: readInk('dayDisabledInk'),
    }));
    const knob = registry.knobs.find(({ id }) => id === `dateCalendar.${name}`)!;
    const style = document.createElement('style');
    style.textContent = `@layer vanguard.config {
      body[data-design-language='default'] { ${knob.var}: ${knob.classic}; }
    }`;
    head.append(style);
    try {
      const { defaultLookLight: restored } = readPresetStyles(() => ({
        dayInk: readInk('dayInk'),
        dayOutsideInk: readInk('dayOutsideInk'),
        dayDisabledInk: readInk('dayDisabledInk'),
      }));
      expect(classic).toBe(classicInks[name]);
      expect(defaultInks[name]).not.toBe(classic);
      expect(restored).toEqual({ ...defaultInks, [name]: classic });
    } finally {
      style.remove();
    }
  },
});

export const RestoreClassicDayInk = restoreDayInk('dayInk');
export const RestoreClassicDayOutsideInk = restoreDayInk('dayOutsideInk');
export const RestoreClassicDayDisabledInk = restoreDayInk('dayDisabledInk');
