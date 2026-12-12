import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent as browserEvents } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
import { CheckBox } from './CheckBox';

const meta = { title: 'Vanguard/CheckBox/Hostless', component: CheckBox } satisfies Meta<typeof CheckBox>;
export default meta;
type Story = StoryObj<typeof CheckBox>;

export const StrokeFillAndGlyph: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-hostless-checkboxes>
      <style>{'[data-hostless-checkboxes] .vanguard-checkbox { transition: none; }'}</style>
      <CheckBox testId="unchecked" label="Unchecked" />
      <CheckBox testId="checked" label="Checked" defaultChecked />
      <CheckBox testId="mixed" label="Mixed" defaultChecked intermediate />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const square = (name: string) => canvas.getByTestId(name).querySelector<HTMLElement>('.vanguard-checkbox')!;
    const unchecked = square('unchecked');
    const checked = square('checked');
    const mixed = square('mixed');
    const glyph = (box: HTMLElement) => box.querySelector('svg path');
    await waitFor(() => {
      expect(glyph(checked)).toBeTruthy();
      expect(glyph(mixed)).toBeTruthy();
    });
    expect(getComputedStyle(checked).getPropertyValue('--fn-bg-cta').trim()).toBe('');
    const styles = readPresetStyles(() => {
      const off = getComputedStyle(unchecked);
      const on = getComputedStyle(checked);
      return {
        unchecked: [off.borderTopWidth, off.backgroundColor, off.boxShadow],
        checked: [on.borderTopWidth, on.borderTopColor, on.backgroundColor],
        marks: [getComputedStyle(glyph(checked)!).fill, getComputedStyle(glyph(mixed)!).fill],
      };
    });
    for (const scheme of ['designLanguageLight', 'designLanguageDark'] as const) {
      expect(styles[scheme].unchecked).toEqual(['0px', 'rgba(0, 0, 0, 0)', 'none']);
      expect(styles[scheme].checked[0]).toBe('0px');
    }
    const shadow = 'rgba(0, 0, 0, 0.05) 0px 1px 2px 0px';
    expect(styles.shadcnLight).toEqual({
      unchecked: ['1px', 'rgba(0, 0, 0, 0)', shadow],
      checked: ['1px', 'oklch(0.205 0 0)', 'oklch(0.205 0 0)'],
      marks: ['oklch(0.985 0 0)', 'oklch(0.985 0 0)'],
    });
    expect(styles.shadcnDark).toEqual({
      unchecked: ['1px', 'oklch(1 0 0 / 0.045)', shadow],
      checked: ['1px', 'oklch(0.922 0 0)', 'oklch(0.922 0 0)'],
      marks: ['oklch(0.205 0 0)', 'oklch(0.205 0 0)'],
    });
  },
};

export const DisabledCheckedAndLabelPaint: Story = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previous = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'shadcn');
    return () => {
      if (previous === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previous);
      restoreTheme();
    };
  },
  render: () => (
    <div data-hostless-checkboxes>
      <style>{'[data-hostless-checkboxes] .vanguard-checkbox { transition: none; }'}</style>
      <CheckBox testId="unchecked" label="Unchecked" />
      <CheckBox testId="checked" label="Checked" defaultChecked />
      <CheckBox testId="disabled-checked" label="Checked and disabled" defaultChecked disabled />
      <span data-testid="muted-role" style={{ color: 'var(--dl-fg-muted)' }} />
      <span data-testid="ink-role" style={{ color: 'var(--dl-fg)' }} />
      <span data-testid="checked-role" style={{ backgroundColor: 'var(--vgk-check-box-accent)' }} />
      <span data-testid="hover-role" style={{ backgroundColor: 'var(--vgk-check-box-checked-hover-color)' }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const names = ['unchecked', 'checked', 'disabled-checked'];
    const label = (id: string) => canvas.getByTestId(id).querySelector<HTMLElement>('.rc-text')!;
    const square = canvas.getByTestId('disabled-checked').querySelector<HTMLElement>('.vanguard-checkbox')!;
    const inks = () => names.map((id) => getComputedStyle(label(id)).color);
    const read = () => ({
      inks: inks(),
      reference: ['muted-role', 'ink-role', 'muted-role'].map((id) => getComputedStyle(canvas.getByTestId(id)).color),
      square: getComputedStyle(square).backgroundColor,
      checked: getComputedStyle(canvas.getByTestId('checked-role')).backgroundColor,
      hovered: getComputedStyle(canvas.getByTestId('hover-role')).backgroundColor,
    });
    const normal = readPresetStyles(read);
    for (const scheme of ['shadcnLight', 'shadcnDark'] as const) {
      expect.soft(normal[scheme].inks).toEqual(normal[scheme].reference);
      expect.soft(normal[scheme].square).toBe(normal[scheme].checked);
    }
    await browserEvents.hover(square);
    expect(canvas.getByTestId('disabled-checked').matches(':hover')).toBe(true);
    const hover = readPresetStyles(read);
    expect.soft(hover.shadcnLight.square).toBe(hover.shadcnLight.hovered);
    expect.soft(hover.shadcnDark.square).toBe(hover.shadcnDark.hovered);

    canvas.getByTestId('disabled-checked').style.setProperty('--n500', '#123456');
    expect(getComputedStyle(label('disabled-checked')).color).toBe('rgb(18, 52, 86)');

    try {
      for (const look of [null, '']) {
        if (look === null) document.body.removeAttribute('data-design-language');
        else document.body.setAttribute('data-design-language', look);
        await waitFor(() => {
          expect(names.map((id) => label(id).style.color)).toEqual([
            'var(--n600)', 'var(--n900)', 'var(--n500)',
          ]);
        });
      }
    } finally {
      document.body.setAttribute('data-design-language', 'shadcn');
    }
  },
};

export const DisabledCheckedAndMixedFill: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-hostless-checkboxes>
      <style>{'[data-hostless-checkboxes] .vanguard-checkbox { transition: none; }'}</style>
      <CheckBox testId="disabled-checked" label="Checked and disabled" defaultChecked disabled />
      <CheckBox testId="disabled-mixed" label="Mixed and disabled" defaultChecked intermediate disabled />
      <span data-testid="fill" style={{ backgroundColor: 'var(--vgk-check-box-accent)' }} />
      <span data-testid="ink" style={{ color: 'var(--vgk-check-box-checked-ink)' }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const controls = ['disabled-checked', 'disabled-mixed'].map((name) => canvas.getByTestId(name));
    const square = (control: HTMLElement) => control.querySelector('.vanguard-checkbox')!;
    const glyph = (control: HTMLElement) => square(control).querySelector('svg path');
    await waitFor(() => {
      controls.forEach((control) => expect(glyph(control)).toBeTruthy());
    });
    const read = () => ({
      actual: controls.map((control) => [
        getComputedStyle(square(control)).backgroundColor,
        getComputedStyle(glyph(control)!).fill,
      ]),
      expected: controls.map(() => [
        getComputedStyle(canvas.getByTestId('fill')).backgroundColor,
        getComputedStyle(canvas.getByTestId('ink')).color,
      ]),
    });
    const { shadcnLight, shadcnDark } = readPresetStyles(read);
    expect(shadcnLight.actual).toEqual(shadcnLight.expected);
    expect(shadcnDark.actual).toEqual(shadcnDark.expected);
  },
};
