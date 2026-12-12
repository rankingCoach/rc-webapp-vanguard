import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent as browser } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Autocomplete } from '../Autocomplete/Autocomplete';
import { Select } from './Select';

const meta = { title: 'Vanguard/Select/Hostless options' } satisfies Meta;
export default meta;
type Story = StoryObj;

const options = [
  { key: 0, value: 'apple', title: 'Apple' },
  { key: 1, value: 'banana', title: 'Banana', disabled: true },
  { key: 2, value: 'cherry', title: 'Cherry' },
];
const accent = {
  shadcnLight: ['oklch(0.97 0 0)', 'oklch(0.205 0 0)'],
  shadcnDark: ['oklch(0.269 0 0)', 'oklch(0.985 0 0)'],
};
const readPaint = (option: HTMLElement, name: string) => {
  const title = within(option).getByText(name);
  return [getComputedStyle(option).backgroundColor, getComputedStyle(title).color];
};

const optionRows = (autocomplete: boolean): Story => ({
  beforeEach: withoutStorybookTheme,
  render: () => autocomplete ? (
    <Autocomplete
      id="hostless-fruit-autocomplete"
      label="Fruit"
      options={options}
      optionKey="title"
      openOnFocus
      controlled
      multiple
      value={[options[2]]}
      getOptionDisabled={(option) => Boolean(option.disabled)}
    />
  ) : (
    <Select id="hostless-fruit-select" label="Fruit" options={options} value="cherry" />
  ),
  play: async ({ canvasElement }) => {
    const combo = within(canvasElement).getByRole('combobox');
    await userEvent.click(combo);
    const listbox = await within(document.body).findByRole('listbox');
    const choices = within(listbox);
    const first = choices.getByRole('option', { name: 'Apple' });
    const disabled = choices.getByRole('option', { name: 'Banana' });
    const selected = choices.getByRole('option', { name: 'Cherry' });
    expect(getComputedStyle(first).getPropertyValue('--fn-bg').trim()).toBe('');
    await expect(selected).toHaveAttribute('aria-selected', 'true');
    await expect(disabled).toHaveAttribute('aria-disabled', 'true');

    const read = () => {
      const row = getComputedStyle(first);
      const label = getComputedStyle(within(first).getByText('Apple'));
      const unavailable = getComputedStyle(disabled);
      return {
        size: [row.height, label.fontSize, label.lineHeight, row.borderRadius, row.padding],
        disabled: [unavailable.backgroundColor, unavailable.opacity],
        selected: readPaint(selected, 'Cherry'),
        active: readPaint(first, 'Apple'),
      };
    };
    await browser.hover(first);
    const hovered = readPresetStyles(read);
    await browser.unhover(first);
    if (autocomplete) {
      await userEvent.keyboard('{Home}');
      await waitFor(() => expect(combo).toHaveAttribute('aria-activedescendant', first.id));
    } else {
      await userEvent.keyboard('{Home}');
      await expect(first).toHaveFocus();
    }
    const focused = readPresetStyles(read);
    const legacyGeometry = autocomplete
      ? ['36px', '16px', '24px', '0px', '6px 16px']
      : ['40px', '16px', '28px', '0px', '6px 16px'];
    expect(focused.designLanguageLight.size).toEqual(legacyGeometry);
    expect(focused.designLanguageDark.size).toEqual(legacyGeometry);
    const legacySelection = autocomplete ? 'rgba(25, 118, 210, 0.08)' : 'rgba(0, 0, 0, 0)';
    for (const scheme of ['designLanguageLight', 'designLanguageDark'] as const) {
      expect(focused[scheme].selected[0]).toBe(legacySelection);
      expect(focused[scheme].disabled).toEqual(['rgba(0, 0, 0, 0)', '0.38']);
    }
    await browser.hover(selected);
    const hoveredSelection = readPresetStyles(() => readPaint(selected, 'Cherry'));
    for (const scheme of ['shadcnLight', 'shadcnDark'] as const) {
      expect(hovered[scheme].active).toEqual(accent[scheme]);
      expect(focused[scheme].active).toEqual(accent[scheme]);
      expect(focused[scheme].selected).toEqual(accent[scheme]);
      expect(hoveredSelection[scheme]).toEqual(accent[scheme]);
      expect(focused[scheme].disabled).toEqual(['rgba(0, 0, 0, 0)', '0.5']);
      expect(focused[scheme].size).toEqual(['32px', '14px', '20px', '6px', '6px 8px']);
    }

    if (!autocomplete) {
      listbox.style.setProperty('--fn-bg', '#394d61');
      try {
        const branded = readPresetStyles(() => getComputedStyle(selected).backgroundColor);
        expect(branded.shadcnLight).toBe('rgb(57, 77, 97)');
        expect(branded.shadcnDark).toBe('rgb(57, 77, 97)');
      } finally {
        listbox.style.removeProperty('--fn-bg');
      }
    }
  },
});

export const SelectOptions = optionRows(false);
export const AutocompleteOptions = optionRows(true);
