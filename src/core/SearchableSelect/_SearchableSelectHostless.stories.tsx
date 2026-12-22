import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent as browserEvents } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, userEvent, waitFor, within } from 'storybook/test';
// Include the shared listbox rules that also ship in the monolithic app stylesheet.
import '../Select/Select.module.scss';
import { SearchableSelect } from './SearchableSelect';
import { testOptions } from './stories/_SearchableSelect.default';

const meta = { title: 'Vanguard/SearchableSelect/Hostless', component: SearchableSelect } satisfies Meta<typeof SearchableSelect>;
export default meta;
type Story = StoryObj<typeof SearchableSelect>;

export const OpenTriggerAndMenuPaint: Story = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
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
    const defaultBackground = 'var(--n000, var(--vgk-role-surface))';
    await waitFor(() => expect(trigger.style.background).toBe(defaultBackground));
    const item = within(list).getByRole('option', { name: 'image.com' });
    const footer = within(list).getByTestId('search-selector-footer-menu').parentElement!;
    const styles = readPresetStyles(() => ({
      trigger: getComputedStyle(trigger).backgroundColor,
      item: getComputedStyle(item).backgroundColor,
      footer: getComputedStyle(footer).backgroundColor,
      divider: getComputedStyle(footer).borderTopWidth,
    }));
    expect.soft(styles.defaultLookLight).toEqual({
      trigger: 'oklch(1 0 0)', item: 'oklch(1 0 0)', footer: 'oklch(1 0 0)', divider: '1px',
    });
    expect(styles.defaultLookDark).toEqual({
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
      document.body.setAttribute('data-design-language', 'default');
      await waitFor(() => expect(trigger.style.background).toBe(defaultBackground));
      const host = readPresetStyles(readTrigger);
      expect.soft(host.defaultLookLight).toBe('rgb(225, 230, 235)');
      expect(host.defaultLookDark).toBe('rgb(225, 230, 235)');
    } finally {
      canvasElement.style.removeProperty('--n000');
      if (previousLook !== null) document.body.setAttribute('data-design-language', previousLook);
    }
  },
};

const Example = () => (
  <div style={{ width: 360 }}>
    <SearchableSelect options={testOptions} value="marvel.com" />
  </div>
);

export const SelectedRowFill: Story = {
  beforeEach: withoutStorybookTheme,
  render: Example,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('combobox'));
    const list = await within(document.body).findByRole('listbox');
    const selected = within(list).getByRole('option', { name: 'marvel.com', selected: true });
    const read = () => getComputedStyle(selected).backgroundColor;
    const paint = readPresetStyles(read);
    expect.soft(paint.defaultLookLight).toBe('oklch(0.97 0 0)');
    expect(paint.defaultLookDark).toBe('oklch(0.269 0 0)');
  },
};

export const HostedSelectedRowInteraction: Story = {
  beforeEach: withoutStorybookTheme,
  render: Example,
  play: async ({ canvasElement }) => {
    await browserEvents.click(within(canvasElement).getByRole('combobox'));
    const list = await within(document.body).findByRole('listbox');
    list.style.setProperty('--fn-bg', 'rgb(20, 40, 60)');
    list.style.setProperty('--fn-bg-hov-n-gl', 'rgb(255, 0, 0)');
    const options = within(list);
    const previous = options.getByRole('option', { name: 'grenierbrasserie.com' });
    const selected = options.getByRole('option', { name: 'marvel.com', selected: true });
    selected.style.transition = 'none';
    const readDefaultLookFill = () => {
      const { defaultLookLight, defaultLookDark } = readPresetStyles(() => getComputedStyle(selected).backgroundColor);
      return [defaultLookLight, defaultLookDark];
    };
    const interactiveFill = 'color(srgb 1 0 0 / 0.15)';

    await browserEvents.hover(previous);
    expect(readDefaultLookFill()).toEqual(['rgb(20, 40, 60)', 'rgb(20, 40, 60)']);
    await browserEvents.hover(selected);
    expect(selected.matches(':hover')).toBe(true);
    expect.soft(readDefaultLookFill()).toEqual([interactiveFill, interactiveFill]);

    await browserEvents.hover(previous);
    previous.focus();
    await browserEvents.keyboard('{ArrowDown}');
    await expect(selected).toHaveFocus();
    expect(selected.matches(':focus-visible')).toBe(true);
    expect(readDefaultLookFill()).toEqual([interactiveFill, interactiveFill]);
  },
};

export const ClosedTriggerBacking: Story = {
  beforeEach: withoutStorybookTheme,
  render: Example,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByTestId('vanguard-searchable-select-input');
    trigger.style.transition = 'none';
    const read = () => getComputedStyle(trigger).backgroundColor;
    const expectPaint = () => {
      const paint = readPresetStyles(read);
      expect.soft(paint.designLanguageLight).toBe('rgba(0, 0, 0, 0)');
      expect.soft(paint.designLanguageDark).toBe('rgba(0, 0, 0, 0)');
      expect.soft(paint.defaultLookLight).toBe('rgba(0, 0, 0, 0)');
      expect.soft(paint.defaultLookDark).toBe('oklch(1 0 0 / 0.045)');
    };
    expectPaint();
    await browserEvents.hover(canvas.getByRole('combobox'));
    expect(trigger.matches(':hover')).toBe(true);
    expectPaint();
    const outline = trigger.querySelector('fieldset')!;
    const outlinePaint = readPresetStyles(() => getComputedStyle(outline).backgroundColor);
    expect(outlinePaint.defaultLookDark).toBe('rgba(0, 0, 0, 0)');
  },
};

export const DarkCaretPaint: Story = {
  beforeEach: OpenTriggerAndMenuPaint.beforeEach,
  globals: { theme: 'dark' },
  render: () => (
    <div data-testid="caret-ground" style={{ backgroundColor: 'var(--vgk-role-background)' }}>
      <Example />
      <span data-testid="caret-role" style={{ color: 'var(--vgk-role-fg-muted)' }} />
    </div>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByTestId('vanguard-searchable-select-input');
    const caret = trigger.querySelector('[data-icon="caret-down"] svg path')!;
    const ground = canvas.getByTestId('caret-ground');
    const fill = getComputedStyle(caret).fill;
    const backing = getComputedStyle(trigger).backgroundColor;
    const pixel = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const luminance = (...layers: string[]) => {
      pixel.clearRect(0, 0, 1, 1);
      for (const layer of layers) {
        pixel.fillStyle = layer;
        pixel.fillRect(0, 0, 1, 1);
      }
      const [r, g, b] = Array.from(pixel.getImageData(0, 0, 1, 1).data, (value) => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const layers = [getComputedStyle(ground).backgroundColor, backing];
    const background = luminance(...layers);
    const foreground = luminance(...layers, fill);
    const contrast = (Math.max(background, foreground) + 0.05) / (Math.min(background, foreground) + 0.05);
    expect(contrast, `Caret ${fill} on ${layers.join(' + ')} (contrast ${contrast.toFixed(2)}:1)`).toBeGreaterThanOrEqual(3);
    expect(fill).toBe(getComputedStyle(canvas.getByTestId('caret-role')).color);

    ground.style.setProperty('--n400', 'rgb(225, 175, 125)');
    expect(getComputedStyle(caret).fill).toBe('rgb(225, 175, 125)');
  },
};

export const OpenListShape: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div style={{ width: 360 }}>
      <SearchableSelect
        options={[
          ...testOptions,
          { key: 'described', value: 'described', title: 'Described option', description: 'Additional detail' },
        ]}
        value="marvel.com"
        displaySearchBarMinimumElements={1}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await browserEvents.click(within(canvasElement).getByRole('combobox'));
    const list = await within(document.body).findByRole('listbox');
    const paper = list.closest<HTMLElement>('[data-slot=menu-paper]')!;
    const option = within(list).getByRole('option', { name: 'image.com' });
    const described = within(list).getByRole('option', { name: /Described option/ });
    const read = () => ({
      row: [option.offsetHeight, getComputedStyle(option).padding],
      inset: [getComputedStyle(paper).padding, getComputedStyle(list).padding],
      edge: [getComputedStyle(paper).borderRadius, getComputedStyle(paper).borderTopWidth],
    });
    const shape = readPresetStyles(read);
    expect(within(list).getByTestId('search-select-input-search')).toBeInTheDocument();
    expect(within(list).getByTestId('search-selector-footer-menu')).toBeInTheDocument();
    const compact = { row: [32, '6px 8px'], inset: ['4px', '0px'], edge: ['8px', '1px'] };
    expect.soft(shape.defaultLookLight).toEqual(compact);
    expect(shape.defaultLookDark).toEqual(compact);

    const describedHeight = readPresetStyles(() => described.offsetHeight);
    expect(describedHeight.defaultLookLight).toBeGreaterThan(32);
    expect(describedHeight.defaultLookDark).toBeGreaterThan(32);

    const restore = {
      '--vgk-searchable-select-paper-padding': '4px 4px 8px',
      '--vgk-searchable-select-list-padding': '4px',
      '--vgk-searchable-select-option-padding-block': '8px',
    };
    for (const [name, value] of Object.entries(restore)) paper.style.setProperty(name, value);
    try {
      const restored = readPresetStyles(read);
      const previous = { row: [36, '8px'], inset: ['4px 4px 8px', '4px'], edge: ['8px', '1px'] };
      expect(restored.defaultLookLight).toEqual(previous);
      expect(restored.defaultLookDark).toEqual(previous);
    } finally {
      for (const name of Object.keys(restore)) paper.style.removeProperty(name);
    }
  },
};
