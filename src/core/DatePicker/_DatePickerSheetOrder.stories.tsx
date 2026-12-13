import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
// Storybook shares one page: whichever story module loads first inserts its sheets first.
// Load the calendar preset story before the picker's own sheets, as a Storybook session that opens it first does.
import './_DateCalendarDesignLanguage.stories';
import styles from './DatePicker.module.scss';
import shellStyles from './DatePickerShell.module.scss';
import { DateCalendar } from './DateCalendar';

const meta = {
  title: 'Vanguard/DatePicker/Sheet Order',
  component: DateCalendar,
  args: { value: new Date(2026, 3, 10), disableHighlightToday: true, reduceAnimations: true },
} satisfies Meta<typeof DateCalendar>;

export default meta;
type Story = StoryObj<typeof meta>;

const sheetIndex = (file: string) =>
  Array.from(document.querySelectorAll('style[data-vite-dev-id]')).findIndex((node) =>
    (node.getAttribute('data-vite-dev-id') ?? '').endsWith(`/src/core/DatePicker/${file}`),
  );

/** The packed vanguard.css emits DatePicker.module before DatePickerShell.module; equal-specificity paper rules rely on it. */
export const ClassicPaperMatchesPackedOrder: Story = {
  beforeEach: () => {
    const prior = document.body.getAttribute('data-design-language');
    document.body.removeAttribute('data-design-language');
    return () => {
      if (prior !== null) document.body.setAttribute('data-design-language', prior);
    };
  },
  render: (args) => (
    <div data-testid="paper" className={`${styles.paper} ${shellStyles.desktopPaper}`}>
      <DateCalendar {...args} />
    </div>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const picker = sheetIndex('DatePicker.module.scss');
    const shell = sheetIndex('DatePickerShell.module.scss');
    expect(picker).toBeGreaterThanOrEqual(0);
    expect(shell).toBeGreaterThan(picker);

    const caption = canvasElement.querySelector('.MuiPickersCalendarHeader-label')!;
    expect(caption).not.toBeNull();
    expect(getComputedStyle(canvas.getByTestId('paper')).color).toBe('rgba(0, 0, 0, 0.87)');
    expect(getComputedStyle(caption).color).toBe('rgba(0, 0, 0, 0.87)');
  },
};
