import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Autocomplete } from './Autocomplete';

const meta = { title: 'Vanguard/Autocomplete/Default Look', component: Autocomplete } satisfies Meta<typeof Autocomplete>;
export default meta;
type Story = StoryObj<typeof Autocomplete>;

const args = {
  id: 'default-look-fruit',
  label: 'Choose a fruit',
  optionKey: 'title',
  openOnFocus: true,
  options: [{ key: 'apple', value: 'apple', title: 'Apple' }, { key: 'plum', value: 'plum', title: 'Plum' }],
};

const beforeEach = () => {
  const previous = document.body.getAttribute('data-design-language');
  document.body.setAttribute('data-design-language', '');
  return () => {
    if (previous === null) document.body.removeAttribute('data-design-language');
    else document.body.setAttribute('data-design-language', previous);
  };
};

export const DarkPopup: Story = {
  args,
  globals: { theme: 'dark' },
  beforeEach,
  render: (props) => (
    <>
      <Autocomplete {...props} />
      <span data-testid="popup-theme" style={{
        backgroundColor: 'var(--fn-bg-surface, var(--dl-surface))',
        color: 'var(--fn-fg, var(--dl-fg))',
      }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('combobox'));
    const listbox = await within(document.body).findByRole('listbox');
    const paper = listbox.closest('.MuiAutocomplete-paper')!;
    const expected = getComputedStyle(canvas.getByTestId('popup-theme'));
    expect(canvasElement.contains(paper)).toBe(false);
    expect(getComputedStyle(paper).colorScheme).toBe('dark');
    expect(getComputedStyle(paper).backgroundColor).toBe(expected.backgroundColor);
    expect(getComputedStyle(within(listbox).getByRole('option', { name: 'Apple' })).color).toBe(expected.color);
  },
};

const floatingLabelNotch = (theme: 'light' | 'dark'): Story => ({
  args,
  globals: { theme },
  beforeEach,
  render: (props) => (
    <>
      <Autocomplete {...props} />
      <span data-testid="field-ground" style={{ backgroundColor: 'var(--fn-bg, var(--dl-surface))' }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox');
    await userEvent.click(input);
    const field = input.closest('.MuiOutlinedInput-root')!;
    const label = canvas.getByText('Choose a fruit', { selector: 'label' });
    await waitFor(() => expect(label).toHaveAttribute('data-shrink', 'true'));
    await waitFor(() => {
      const top = field.getBoundingClientRect().top;
      const labelBox = label.getBoundingClientRect();
      expect(labelBox.top).toBeLessThan(top);
      expect(labelBox.bottom).toBeGreaterThan(top);
      expect(getComputedStyle(field).boxShadow).not.toBe('none');
    });
    expect(getComputedStyle(label).colorScheme).toBe(theme);
    expect(getComputedStyle(label).backgroundColor).toBe(getComputedStyle(canvas.getByTestId('field-ground')).backgroundColor);
  },
});

export const LightFloatingLabelNotch = floatingLabelNotch('light');
export const DarkFloatingLabelNotch = floatingLabelNotch('dark');
