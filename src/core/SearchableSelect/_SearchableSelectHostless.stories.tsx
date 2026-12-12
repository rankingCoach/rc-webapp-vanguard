import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { SearchableSelect } from './SearchableSelect';
import { testOptions } from './stories/_SearchableSelect.default';

const meta = { title: 'Vanguard/SearchableSelect/Hostless', component: SearchableSelect } satisfies Meta<typeof SearchableSelect>;
export default meta;
type Story = StoryObj<typeof SearchableSelect>;

export const OpenTriggerAndMenuPaint: Story = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'shadcn');
    return () => {
      if (previousLook === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previousLook);
      restoreTheme();
    };
  },
  render: () => (
    <div style={{ width: 360 }}>
      <SearchableSelect options={testOptions} value="marvel.com" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByTestId('vanguard-searchable-select-input');
    trigger.style.transition = 'none';
    await userEvent.click(canvas.getByRole('combobox'));
    const list = await within(document.body).findByRole('listbox');
    const defaultBackground = 'var(--n000, var(--dl-surface))';
    await waitFor(() => expect(trigger.style.background).toBe(defaultBackground));
    const item = within(list).getByRole('option', { name: 'image.com' });
    const footer = within(list).getByTestId('search-selector-footer-menu').parentElement!;
    const styles = readPresetStyles(() => ({
      trigger: getComputedStyle(trigger).backgroundColor,
      item: getComputedStyle(item).backgroundColor,
      footer: getComputedStyle(footer).backgroundColor,
      divider: getComputedStyle(footer).borderTopWidth,
    }));
    expect.soft(styles.shadcnLight).toEqual({
      trigger: 'oklch(1 0 0)', item: 'oklch(1 0 0)', footer: 'oklch(1 0 0)', divider: '1px',
    });
    expect(styles.shadcnDark).toEqual({
      trigger: 'oklch(0.205 0 0)', item: 'oklch(0.205 0 0)', footer: 'oklch(0.205 0 0)', divider: '1px',
    });

    const previousLook = document.body.getAttribute('data-design-language');
    document.body.removeAttribute('data-design-language');
    try {
      await waitFor(() => expect(trigger.style.background).toBe('var(--n000)'));
      expect(getComputedStyle(trigger).backgroundColor).toBe('rgba(0, 0, 0, 0)');
      canvasElement.style.setProperty('--n000', 'rgb(225, 230, 235)');
      const readTrigger = () => getComputedStyle(trigger).backgroundColor;
      expect(readTrigger()).toBe('rgb(225, 230, 235)');
      document.body.setAttribute('data-design-language', 'shadcn');
      await waitFor(() => expect(trigger.style.background).toBe(defaultBackground));
      const host = readPresetStyles(readTrigger);
      expect.soft(host.shadcnLight).toBe('rgb(225, 230, 235)');
      expect(host.shadcnDark).toBe('rgb(225, 230, 235)');
    } finally {
      canvasElement.style.removeProperty('--n000');
      if (previousLook !== null) document.body.setAttribute('data-design-language', previousLook);
    }
  },
};
