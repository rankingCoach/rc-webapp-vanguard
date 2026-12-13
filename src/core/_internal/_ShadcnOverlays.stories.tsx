import type { StoryObj } from '@storybook/react-vite';
import { Autocomplete } from '@vanguard/Autocomplete/Autocomplete';
import { DatePicker } from '@vanguard/DatePicker/DatePicker';
import { DropdownMenu } from '@vanguard/DropdownMenu/DropdownMenu';
import { Menu } from '@vanguard/Menu/Menu';
import { Popover } from '@vanguard/Popover/Popover';
import { Select } from '@vanguard/Select/Select';
import { useRef, useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';

export default { title: 'Vanguard/Presets/Overlay surfaces' };

const OverlaySurfaces = () => {
  const [menuAnchor, setMenuAnchor] = useState<HTMLButtonElement | null>(null);
  const dropdownAnchor = useRef<HTMLButtonElement>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, padding: 48 }}>
      <Popover message="Popover content" arrow={false} theme="default">
        <button type="button">Popover anchor</button>
      </Popover>
      <button type="button" onClick={(event) => setMenuAnchor(event.currentTarget)}>Menu anchor</button>
      <Menu open={!!menuAnchor} anchorEl={menuAnchor} onOpenChange={() => setMenuAnchor(null)} items={[{ children: 'Menu action' }]} />
      <button type="button" ref={dropdownAnchor} onClick={() => setDropdownOpen(true)}>Dropdown anchor</button>
      <DropdownMenu open={dropdownOpen} anchorEl={dropdownAnchor} onOpenChange={setDropdownOpen} items={[{ title: 'Dropdown action' }]} />
      <div data-testid="select-field">
        <Select options={[{ key: 'first', value: 'first', title: 'Select option' }]} />
      </div>
      <div data-testid="autocomplete-field">
        <Autocomplete inputAriaLabel="Autocomplete" openOnFocus options={['Autocomplete option']} />
      </div>
      <div data-testid="calendar-field">
        <DatePicker locale="en_US" label="Calendar" value={new Date(2026, 0, 15).getTime()} />
      </div>
      <span data-testid="paint-reference" hidden />
    </div>
  );
};

const paintOf = (element: Element, paddedElement = element) => {
  const { backgroundColor, borderTopColor, borderTopLeftRadius, borderTopStyle, borderTopWidth, boxShadow, color, filter } =
    getComputedStyle(element);
  return {
    backgroundColor, borderTopColor, borderTopLeftRadius, borderTopStyle, borderTopWidth, boxShadow, color, filter,
    padding: getComputedStyle(paddedElement).padding,
  };
};

const settle = { timeout: 5000 };

const sample = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  const body = within(document.body);

  const anchor = canvas.getByRole('button', { name: 'Popover anchor' });
  await userEvent.hover(anchor);
  const tooltip = await body.findByRole('tooltip', {}, settle);
  const popover = paintOf(tooltip.querySelector('.MuiTooltip-tooltip')!);
  await userEvent.unhover(anchor);

  await userEvent.click(canvas.getByRole('button', { name: 'Menu anchor' }));
  const menuList = await body.findByRole('menu', {}, settle);
  const menu = paintOf(menuList.closest('[data-slot="menu-paper"]')!, menuList);
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(body.queryByRole('menu')).toBeNull(), settle);

  await userEvent.click(canvas.getByRole('button', { name: 'Dropdown anchor' }));
  const dropdownList = await body.findByRole('menu', {}, settle);
  const dropdown = paintOf(dropdownList);
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(body.queryByRole('menu')).toBeNull(), settle);

  await userEvent.click(within(canvas.getByTestId('select-field')).getByRole('combobox'));
  const selectList = await body.findByRole('listbox', {}, settle);
  const select = paintOf(selectList.closest('[data-slot="menu-paper"]')!, selectList);
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(body.queryByRole('listbox')).toBeNull(), settle);

  await userEvent.click(within(canvas.getByTestId('autocomplete-field')).getByRole('combobox'));
  const autocompleteList = await body.findByRole('listbox', {}, settle);
  const autocomplete = paintOf(autocompleteList.closest('.MuiAutocomplete-paper')!, autocompleteList);
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(body.queryByRole('listbox')).toBeNull(), settle);

  await userEvent.click(within(canvas.getByTestId('calendar-field')).getByRole('group'));
  const calendar = await body.findByRole('dialog', {}, settle);
  const datePicker = paintOf(calendar.querySelector('.MuiPickersPopper-paper')!);
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(body.queryByRole('dialog')).toBeNull(), settle);

  return { popover, menu, dropdown, select, autocomplete, datePicker };
};

const story = (look: '' | 'default', scheme: 'light' | 'dark', play: NonNullable<StoryObj['play']>): StoryObj => ({
  globals: { theme: scheme, viewport: { value: 'desktop', isRotated: false } },
  parameters: { viewport: { options: { desktop: { name: 'Desktop', styles: { width: '1280px', height: '900px' } } } } },
  beforeEach: () => {
    const body = document.body;
    const attr = 'data-design-language';
    const previous = body.getAttribute(attr);
    const overrides = ['--fn-bg-surface', '--fn-fg'].map((name) => ({
      name, value: body.style.getPropertyValue(name), priority: body.style.getPropertyPriority(name),
    }));
    body.setAttribute(attr, look);
    if (look === 'default') {
      for (const { name } of overrides) body.style.setProperty(name, 'initial');
    }
    return () => {
      if (previous === null) body.removeAttribute(attr);
      else body.setAttribute(attr, previous);
      for (const { name, value, priority } of overrides) body.style.setProperty(name, value, priority);
    };
  },
  render: () => <OverlaySurfaces />,
  play: async (context) => {
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', scheme));
    await play(context);
  },
});

const designLanguageOverlays = (scheme: 'light' | 'dark') => story('', scheme, async ({ canvasElement }) => {
  const dark = scheme === 'dark';
  const base = dark ? '1 1 1' : '0.00392157 0.0156863 0.0431373';
  const surface = dark ? 'rgb(24, 33, 47)' : 'rgb(255, 255, 255)';
  const frame = {
    backgroundColor: surface,
    borderTopStyle: 'none',
    borderTopWidth: '0px',
    borderTopLeftRadius: '4px',
    filter: 'none',
  };
  const menuPaint = {
    ...frame,
    borderTopLeftRadius: '16px',
    borderTopColor: 'rgba(0, 0, 0, 0.87)',
    color: 'rgba(0, 0, 0, 0.87)',
    boxShadow: `color(srgb ${base} / 0.16) 0px 12px 40px 0px, color(srgb ${base} / 0.07) 0px 2px 6px 0px`,
    padding: '8px 0px',
  };
  const dropdownInk = dark ? 'rgb(255, 255, 255)' : 'rgb(0, 0, 0)';

  await expect(await sample(canvasElement)).toEqual({
    popover: {
      ...frame,
      borderTopColor: 'rgb(255, 255, 255)',
      color: 'rgb(255, 255, 255)',
      boxShadow: 'rgba(0, 0, 0, 0.25) 0px 0px 8px 0px',
      padding: '8px 16px',
    },
    menu: menuPaint,
    dropdown: {
      ...frame,
      borderTopColor: dropdownInk,
      color: dropdownInk,
      boxShadow: 'none',
      filter: `drop-shadow(color(srgb ${base} / 0.025) 0px 12px 40px) drop-shadow(color(srgb ${base} / 0.05) 0px 8px 14px) drop-shadow(color(srgb ${base} / 0.08) 0px 4px 4px)`,
      padding: '8px 0px',
    },
    select: menuPaint,
    autocomplete: {
      ...frame,
      backgroundColor: 'rgb(255, 255, 255)',
      borderTopColor: 'rgba(0, 0, 0, 0.87)',
      color: 'rgba(0, 0, 0, 0.87)',
      boxShadow: 'rgba(0, 0, 0, 0.2) 0px 2px 1px -1px, rgba(0, 0, 0, 0.14) 0px 1px 1px 0px, rgba(0, 0, 0, 0.12) 0px 1px 3px 0px',
      padding: '8px 0px',
    },
    datePicker: {
      ...frame,
      backgroundColor: 'rgb(255, 255, 255)',
      borderTopColor: 'rgba(0, 0, 0, 0.87)',
      color: 'rgba(0, 0, 0, 0.87)',
      boxShadow: `color(srgb ${base} / 0.08) 0px 8px 24px 0px, color(srgb ${base} / 0.05) 0px 4px 8px 0px, color(srgb ${base} / 0.03) 0px 2px 2px 0px`,
      padding: '0px',
    },
  });
});

export const DesignLanguageLight = designLanguageOverlays('light');
export const DesignLanguageDark = designLanguageOverlays('dark');

const defaultLookOverlays = (scheme: 'light' | 'dark') => story('default', scheme, async ({ canvasElement }) => {
  const reference = within(canvasElement).getByTestId('paint-reference');
  reference.style.backgroundColor = scheme === 'light' ? 'oklch(1 0 0)' : 'oklch(0.205 0 0)';
  reference.style.color = scheme === 'light' ? 'oklch(0.145 0 0)' : 'oklch(0.985 0 0)';
  reference.style.border = scheme === 'light' ? '1px solid oklch(0.922 0 0)' : '1px solid oklch(1 0 0 / 10%)';
  reference.style.borderRadius = '0.5rem';
  reference.style.boxShadow = '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)';
  reference.style.padding = '4px';
  const list = paintOf(reference);
  const surface = { ...list, padding: '16px' };
  // The compact calendar owns its content inset, and the paper shadow uses the host's tint.
  const shadowTint = 'rgb(from var(--fn-shadow) r g b / 0.1)';
  reference.style.boxShadow = `0 4px 6px -1px ${shadowTint}, 0 2px 4px -2px ${shadowTint}`;
  const datePicker = { ...list, boxShadow: getComputedStyle(reference).boxShadow, padding: '0px' };
  expect(datePicker.boxShadow).not.toBe('none');

  await expect(await sample(canvasElement)).toEqual({
    popover: surface,
    menu: list,
    dropdown: list,
    select: list,
    autocomplete: list,
    datePicker,
  });
});

export const ShadcnLight = defaultLookOverlays('light');
export const ShadcnDark = defaultLookOverlays('dark');

export const ShadcnReseller = story('default', 'light', async ({ canvasElement }) => {
  document.body.style.setProperty('--fn-bg-surface', '#123456');
  document.body.style.setProperty('--fn-fg', '#f4f6fb');

  const surfaces = await sample(canvasElement);
  for (const surface of Object.values(surfaces)) {
    await expect(surface).toMatchObject({
      backgroundColor: 'rgb(18, 52, 86)',
      color: 'rgb(244, 246, 251)',
      borderTopWidth: '1px',
    });
  }
});
