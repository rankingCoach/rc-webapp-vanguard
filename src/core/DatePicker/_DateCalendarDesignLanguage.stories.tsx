import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { DateCalendar } from './DateCalendar';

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
      <span data-testid="focus-ring" style={{ boxShadow: 'var(--dl-ring)' }} />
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
    const shadcn = { size: ['32px', '32px', '32px'], radius: '8px', focusRing: true };
    expect(readPresetStyles(measure)).toEqual({
      designLanguageLight: designLanguage,
      designLanguageDark: designLanguage,
      shadcnLight: { ...shadcn, selection: ['oklch(0.205 0 0)', 'oklch(0.985 0 0)'], focusFill: 'oklch(0.97 0 0)' },
      shadcnDark: { ...shadcn, selection: ['oklch(0.922 0 0)', 'oklch(0.205 0 0)'], focusFill: 'oklch(0.269 0 0)' },
    });
  },
};
