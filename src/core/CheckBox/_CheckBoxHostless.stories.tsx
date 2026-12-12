import type { Meta, StoryObj } from '@storybook/react-vite';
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
