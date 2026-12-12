import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { DatePicker } from './DatePicker';

const meta = { title: 'Vanguard/DatePicker/Default Look', component: DatePicker } satisfies Meta<typeof DatePicker>;
export default meta;
type Story = StoryObj<typeof DatePicker>;

export const DarkPopup: Story = {
  args: { locale: 'en_US', value: new Date(2024, 2, 15).getTime() },
  globals: { theme: 'dark' },
  beforeEach: () => {
    const previous = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', '');
    return () => {
      if (previous === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previous);
    };
  },
  render: (props) => (
    <>
      <DatePicker {...props} />
      <span data-testid="popup-theme" style={{
        backgroundColor: 'var(--fn-bg-surface, var(--dl-surface))',
        color: 'var(--fn-fg, var(--dl-fg))',
      }} />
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
    expect(getComputedStyle(date).color).toBe(expected.color);
  },
};
