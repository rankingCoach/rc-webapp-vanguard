import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles } from '@test-utils/storybook-preset-styles';
import { page, userEvent } from '@test-utils/storybook-browser-events';
import { expect, waitFor } from 'storybook/test';
import type { CSSProperties } from 'react';

import { Autocomplete } from '../../Autocomplete/Autocomplete';
import { DatePicker } from '../../DatePicker/DatePicker';
import { Input } from '../../Input/Input';
import { Select } from '../../Select/Select';
import { Textarea } from '../../Textarea/Textarea';
import { VanguardThemeProvider } from '../../VanguardThemeProvider/VanguardThemeProvider';

const options = [{ key: 'apple', value: 'apple', title: 'Apple' }];
const surface = {
  display: 'grid',
  gap: 20,
  width: 360,
  '--buttons-border-radius': 'initial',
  '--fn-bg-surface': '#fff',
  '--e500': '#aa0050',
} as CSSProperties;

const Fields = () => (
  <div style={surface}>
    <Input id="preset-input" label="Name" required placeholder="Enter your name" />
    <Input id="preset-input-small" size="small" placeholder="Search" />
    <Input id="preset-input-disabled" disabled placeholder="Unavailable" />
    <Input
      id="preset-input-invalid"
      placeholder="Invalid"
      formconfig={{ _inputRef: { current: null }, hasError: true, errors: ['Error message'] }}
    />
    <Select id="preset-select" label="Fruit" required options={options} value="apple" />
    <Textarea id="preset-textarea" label="Notes" required placeholder="Enter your notes" rows={1} />
    <Autocomplete id="preset-autocomplete" label="Find a fruit" optionKey="title" options={options} />
    <div data-testid="preset-date">
      <DatePicker locale="en_US" label="Date" value={new Date(2024, 2, 15).getTime()} />
    </div>
    <div style={{ '--buttons-border-radius': '17px' } as CSSProperties}>
      <Input id="preset-reseller" placeholder="Branded field" />
      <Textarea id="preset-reseller-multiline" rows={1} placeholder="Branded notes" />
    </div>
  </div>
);

const meta = { title: 'Vanguard/InputBase/Field presets', component: Fields } satisfies Meta<typeof Fields>;
export default meta;
type Story = StoryObj<typeof meta>;

const look = (value: string | null) => () => {
  const body = document.body;
  const previous = body.getAttribute('data-design-language');
  if (value === null) body.removeAttribute('data-design-language');
  else body.setAttribute('data-design-language', value);
  return () => {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
  };
};

const control = (canvas: HTMLElement, name: string) => canvas.querySelector<HTMLElement>(`#preset-${name}`)!;
const field = (canvas: HTMLElement, name: string) =>
  control(canvas, name).closest<HTMLElement>('.MuiOutlinedInput-root')!;
const dateField = (canvas: HTMLElement) => canvas.querySelector<HTMLElement>('[data-testid=preset-date] .MuiPickersInputBase-root')!;
const border = (root: HTMLElement) => getComputedStyle(root.querySelector('fieldset')!);

export const DesignLanguageFieldStyles: Story = {
  globals: { theme: 'light' },
  beforeEach: look(''),
  play: async ({ canvasElement: canvas }) => {
    const readings = ['input', 'input-small', 'select', 'textarea', 'autocomplete', 'date'].map((name) => {
      const root = name === 'date' ? dateField(canvas) : field(canvas, name);
      const css = getComputedStyle(name === 'date' ? root : control(canvas, name));
      return [name, root.getBoundingClientRect().height, css.fontSize, border(root).borderTopColor,
        getComputedStyle(root.querySelector('legend')!).display];
    });
    expect(readings).toEqual([
      ['input', 47, '16px', 'rgba(0, 0, 0, 0)', 'none'],
      ['input-small', 32, '13px', 'rgba(0, 0, 0, 0.87)', 'none'],
      ['select', 48, '16px', 'rgba(0, 0, 0, 0)', 'none'],
      ['textarea', 76, '16px', 'rgba(0, 0, 0, 0)', 'none'],
      ['autocomplete', 47, '16px', 'rgba(0, 0, 0, 0)', 'none'],
      ['date', 47, '16px', 'rgb(185, 197, 216)', 'none'],
    ]);

    expect(getComputedStyle(field(canvas, 'reseller')).borderRadius).toBe('17px');
    expect(getComputedStyle(field(canvas, 'reseller-multiline')).borderRadius).toBe('17px');
    expect(getComputedStyle(field(canvas, 'input-invalid')).boxShadow).toContain('rgb(170, 0, 80) 0px 0px 0px 4px');
    expect(getComputedStyle(field(canvas, 'input-disabled')).boxShadow).toBe('none');
    await userEvent.click(control(canvas, 'input'));
    await waitFor(() => expect(getComputedStyle(field(canvas, 'input')).backgroundColor).toBe('rgb(255, 255, 255)'));
    expect(border(field(canvas, 'input')).borderTopColor).toBe('rgba(0, 0, 0, 0)');
  },
};

const SHADOW_XS = 'rgba(0, 0, 0, 0.05) 0px 1px 2px 0px';
const shadcn = (theme: 'light' | 'dark'): Story => ({
  globals: { theme },
  beforeEach: look('shadcn'),
  play: async ({ canvasElement: canvas }) => {
    const dark = theme === 'dark';
    const stroke = dark ? 'oklch(1 0 0 / 0.15)' : 'oklch(0.922 0 0)';
    const fill = dark ? 'oklch(1 0 0 / 0.045)' : 'rgba(0, 0, 0, 0)';
    const muted = dark ? 'oklch(0.708 0 0)' : 'oklch(0.556 0 0)';
    const ring = dark ? 'oklch(0.556 0 0)' : 'oklch(0.708 0 0)';
    const ringShadow = ring.replace(')', ' / 0.5) 0px 0px 0px 3px');
    const destructive = dark ? 'oklch(0.704 0.191 22.216)' : 'oklch(0.577 0.245 27.325)';
    const destructiveShadow = destructive.replace(')', ' / 0.2) 0px 0px 0px 3px');

    const cases = [
      ['input', 36], ['input-small', 32], ['select', 36], ['textarea', 64], ['autocomplete', 36], ['date', 36],
    ] as const;
    await waitFor(() => {
      const observed = cases.map(([name]) => {
        const root = name === 'date' ? dateField(canvas) : field(canvas, name);
        const css = getComputedStyle(root);
        const value = getComputedStyle(name === 'date' ? root : control(canvas, name));
        const outline = border(root);
        return [
          name, root.getBoundingClientRect().height, css.colorScheme, css.borderRadius, css.backgroundColor, css.boxShadow,
          outline.borderTopWidth, outline.borderTopColor, value.fontSize, value.lineHeight,
        ];
      });
      expect(observed).toEqual(cases.map(([name, height]) =>
        [name, height, theme, '8px', fill, SHADOW_XS, '1px', stroke, '14px', '20px'],
      ));
    });

    expect.soft(border(field(canvas, 'input-disabled')).borderTopColor).toBe(stroke);
    expect.soft(border(field(canvas, 'input-invalid')).borderTopColor).toBe(destructive);
    expect.soft(getComputedStyle(field(canvas, 'input-invalid')).boxShadow).toContain(destructiveShadow);
    expect.soft(getComputedStyle(field(canvas, 'reseller')).borderRadius).toBe('17px');
    expect.soft(getComputedStyle(field(canvas, 'reseller-multiline')).borderRadius).toBe('17px');
    expect(dateField(canvas).querySelector('legend')!.getBoundingClientRect().width).toBeGreaterThan(0);
    const input = control(canvas, 'input');
    const inputField = field(canvas, 'input');
    const outline = inputField.querySelector('fieldset')!;
    const legend = outline.querySelector('legend')!;
    const label = canvas.querySelector('#preset-input-label')!;

    await userEvent.hover(input);
    expect.soft(border(inputField).borderTopColor).toBe(stroke);
    await userEvent.click(input);
    await waitFor(() => {
      expect(border(inputField).borderTopColor).toBe(ring);
      expect(getComputedStyle(inputField).backgroundColor).toBe(fill);
      expect(getComputedStyle(inputField).boxShadow).toContain(ringShadow);
    });
    expect.soft(getComputedStyle(input, '::placeholder').color).toBe(muted);
    expect.soft(label).toHaveAttribute('data-shrink', 'true');
    expect.soft(label.getBoundingClientRect().top).toBeLessThan(inputField.getBoundingClientRect().top);
    expect(legend.getBoundingClientRect().width).toBeGreaterThan(0);
  },
});

export const ShadcnLightFieldStyles = shadcn('light');
export const ShadcnDarkFieldStyles = shadcn('dark');

const withoutHostTheme = () => {
  const sheets = [...document.querySelectorAll<HTMLStyleElement>('style[data-vite-dev-id]')]
    .filter((style) => style.dataset.viteDevId?.endsWith('/.storybook/theming.css'))
    .map((style) => style.sheet!);
  const previous = sheets.map((sheet) => sheet.disabled);
  for (const sheet of sheets) sheet.disabled = true;
  return () => sheets.forEach((sheet, index) => { sheet.disabled = previous[index]; });
};

const expectHostless = () => {
  const root = getComputedStyle(document.body);
  for (const name of ['--fn-fg', '--p500', '--buttons-border-radius']) {
    expect(root.getPropertyValue(name)).toBe('');
  }
};

const hostlessFieldInk = (theme: 'light' | 'dark', ink: string): Story => ({
  globals: { theme },
  beforeEach: withoutHostTheme,
  render: () => (
    <VanguardThemeProvider config={{ preset: 'default', ownSwitch: true }}>
      <div style={{ display: 'grid', gap: 20, width: 360 }}>
        <Input id="preset-input" defaultValue="Name" />
        <Input id="preset-input-small" size="small" defaultValue="Search" />
        <Input
          id="preset-input-invalid"
          defaultValue="Invalid"
          formconfig={{ _inputRef: { current: null }, hasError: true, errors: ['Error message'] }}
        />
        <Select id="preset-select" options={options} value="apple" />
        <Textarea id="preset-textarea" defaultValue="Notes" />
        <Autocomplete id="preset-autocomplete" optionKey="title" options={options} controlled value={options[0]} />
        <div data-testid="preset-date">
          <DatePicker locale="en_US" label="Date" value={new Date(2024, 2, 15).getTime()} />
        </div>
      </div>
    </VanguardThemeProvider>
  ),
  play: async ({ canvasElement: canvas }) => {
    await waitFor(() => {
      expect(document.documentElement).toHaveAttribute('data-color-scheme', theme);
      expect(document.body).toHaveAttribute('data-design-language', 'shadcn');
    });
    expectHostless();
    const colors = Object.fromEntries(
      ['input', 'input-small', 'input-invalid', 'select', 'textarea', 'autocomplete']
        .map((name) => [name, getComputedStyle(control(canvas, name)).color]),
    );
    expect({
      ...colors,
      date: getComputedStyle(dateField(canvas).querySelector('.MuiPickersInputBase-sectionsContainer')!).color,
    }).toEqual({
      input: ink, 'input-small': ink, 'input-invalid': ink, select: ink, textarea: ink, autocomplete: ink, date: ink,
    });
  },
});

export const DefaultLightHostlessFieldInk = hostlessFieldInk('light', 'oklch(0.145 0 0)');
export const DefaultDarkHostlessFieldInk = hostlessFieldInk('dark', 'oklch(0.985 0 0)');

const TextareaSizingFields = () => (
  <div style={{ display: 'grid', gap: 20, width: 360 }}>
    <Textarea id="preset-textarea-auto" defaultValue="One line" allowBreakLines />
    <Textarea id="preset-textarea-min-rows" minRows={2} defaultValue="Two rows" />
    <Textarea id="preset-textarea-fixed-rows" rows={4} defaultValue="Four rows" />
  </div>
);

export const DefaultHostlessTextareaSizing: Story = {
  globals: { theme: 'dark' },
  beforeEach: withoutHostTheme,
  render: () => (
    <VanguardThemeProvider config={{ preset: 'default', ownSwitch: true }}>
      <TextareaSizingFields />
    </VanguardThemeProvider>
  ),
  play: async ({ canvasElement: canvas }) => {
    expectHostless();
    const height = (name: string) => field(canvas, name).getBoundingClientRect().height;
    await waitFor(() => expect(height('textarea-auto')).toBe(64));
    expect(height('textarea-min-rows')).toBe(76);
    expect(height('textarea-fixed-rows')).toBe(116);

    await userEvent.click(control(canvas, 'textarea-auto'));
    await userEvent.keyboard('{End}{Enter}Second{Enter}Third{Enter}Fourth');
    await waitFor(() => expect(height('textarea-auto')).toBe(116));
  },
};

export const LegacyTextareaSizing: Story = {
  globals: { theme: 'light' },
  render: () => <TextareaSizingFields />,
  play: async ({ canvasElement: canvas }) => {
    const names = ['textarea-auto', 'textarea-min-rows', 'textarea-fixed-rows'];
    const height = () => names.map((name) => field(canvas, name).getBoundingClientRect().height);
    const classic = look(null)();
    try {
      await waitFor(() => expect(height()).toEqual([96, 72, 120]));
    } finally {
      classic();
    }

    const designLanguage = look('')();
    try {
      await waitFor(() => expect(height()).toEqual([124, 100, 148]));
    } finally {
      designLanguage();
    }
  },
};

export const ShadcnOuterLabelAndHighlights: Story = {
  globals: { theme: 'light' },
  beforeEach: look('shadcn'),
  render: () => (
    <div style={{ ...surface, '--fn-fg': 'rgb(12, 34, 56)' } as CSSProperties}>
      <Input id="preset-outer" label="Word" labelType="outer" defaultValue="Apple" highlightWords={['Apple']} />
    </div>
  ),
  play: async ({ canvasElement: canvas }) => {
    const root = field(canvas, 'outer');
    const backdrop = canvas.querySelector('.vanguard-input-backdrop')!;
    const highlight = canvas.querySelector('.vanguard-input-highlights')!;
    const input = getComputedStyle(control(canvas, 'outer'));
    expect(input.color).toBe('rgb(12, 34, 56)');
    expect({
      legend: getComputedStyle(root.querySelector('legend')!).display,
      padding: getComputedStyle(backdrop).padding,
      font: getComputedStyle(highlight).fontSize,
      line: getComputedStyle(highlight).lineHeight,
    }).toEqual({ legend: 'none', padding: input.padding, font: input.fontSize, line: input.lineHeight });
  },
};

export const PresetResponsiveTypography: Story = {
  render: () => (
    <div data-field-typography-probe="">
      <style>{'[data-field-typography-probe] * { transition: none }'}</style>
      <Fields />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const previous = { width: window.innerWidth, height: window.innerHeight };
    const names = ['input', 'input-small', 'select', 'textarea', 'autocomplete'];
    const read = () => [
      ...names.map((name) => getComputedStyle(control(canvasElement, name)).fontSize),
      getComputedStyle(dateField(canvasElement).querySelector('.MuiPickersInputBase-sectionsContainer')!).fontSize,
    ];
    const designLanguage = ['16px', '13px', '16px', '16px', '16px', '16px'];
    const expected = (size: string) => ({
      designLanguageLight: designLanguage, designLanguageDark: designLanguage,
      shadcnLight: Array(6).fill(size), shadcnDark: Array(6).fill(size),
    });
    try {
      await page.viewport(768, 900);
      expect(readPresetStyles(read)).toEqual(expected('14px'));
      await page.viewport(767, 900);
      expect(readPresetStyles(read)).toEqual(expected('16px'));
    } finally {
      await page.viewport(previous.width, previous.height);
    }
  },
};
