import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { Chip } from './Chip';

const meta = { title: 'Vanguard/Hostless/Chip ink and icon', component: Chip } satisfies Meta<typeof Chip>;
export default meta;
type Story = StoryObj<typeof meta>;

export const InkAndDeleteIcon: Story = {
  args: { label: 'Hostless chip' },
  beforeEach: withoutStorybookTheme,
  render: (args) => (
    <>
      <Chip {...args} testId="filled" onDelete={() => undefined} />
      <Chip {...args} testId="outlined" variant="outlined" />
      <span data-testid="foreground-role" style={{ color: 'var(--vgk-role-fg)' }} />
      <span data-testid="muted-role" style={{ color: 'var(--vgk-role-fg-muted)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const ink = (selector: string) => getComputedStyle(canvasElement.querySelector(selector)!).color;
    const read = () => ({
      got: ['[data-testid="filled"]', '[data-testid="outlined"]', '[data-slot="chip-delete"]'].map(ink),
      want: ['[data-testid="foreground-role"]', '[data-testid="foreground-role"]', '[data-testid="muted-role"]'].map(
        ink,
      ),
    });
    const { defaultLookLight, defaultLookDark } = readPresetStyles(read);
    expect.soft(defaultLookLight.got).toEqual(defaultLookLight.want);
    expect.soft(defaultLookDark.got).toEqual(defaultLookDark.want);
  },
};

export const DeleteOnlyFocusRing: Story = {
  args: { label: 'Remove filter' },
  beforeEach: withoutStorybookTheme,
  render: (args) => <Chip {...args} onDelete={() => undefined} />,
  play: async ({ canvasElement }) => {
    const chip = within(canvasElement).getByRole('button', { name: 'Remove filter' });
    chip.style.transition = 'none';
    await userEvent.tab();
    expect(chip).toHaveFocus();
    expect(chip.matches(':focus-visible')).toBe(true);

    const paint = readPresetStyles(() => {
      const { boxShadow, outlineStyle, outlineWidth } = getComputedStyle(chip);
      return { boxShadow, outlineStyle, outlineWidth };
    });
    const legacy = { boxShadow: 'none', outlineStyle: 'none', outlineWidth: '0px' };
    expect(paint.designLanguageLight).toEqual(legacy);
    expect(paint.designLanguageDark).toEqual(legacy);
    expect(paint.defaultLookLight).toEqual({
      boxShadow: 'oklch(0.708 0 0 / 0.5) 0px 0px 0px 3px', outlineStyle: 'solid', outlineWidth: '2px',
    });
    expect(paint.defaultLookDark).toEqual({
      boxShadow: 'oklch(0.556 0 0 / 0.5) 0px 0px 0px 3px', outlineStyle: 'solid', outlineWidth: '2px',
    });
  },
};

/** Every look rings a focused clickable chip. The knob sweep reads the ring here: a delete-only chip has it in the default look only. */
export const ClickableFocusRing: Story = {
  args: { label: 'Open filter' },
  beforeEach: withoutStorybookTheme,
  render: (args) => <Chip {...args} onClick={() => undefined} />,
  play: async ({ canvasElement }) => {
    const chip = within(canvasElement).getByRole('button', { name: 'Open filter' });
    chip.style.transition = 'none';
    await userEvent.tab();
    expect(chip).toHaveFocus();
    expect(chip.matches(':focus-visible')).toBe(true);

    const rings = readPresetStyles(() => getComputedStyle(chip).boxShadow);
    expect(rings.designLanguageLight).toContain('rgb(0, 106, 133) 0px 0px 0px 4px');
    expect(rings.designLanguageDark).toContain('rgb(53, 140, 255) 0px 0px 0px 4px');
    expect(rings.defaultLookLight).toBe('oklch(0.708 0 0 / 0.5) 0px 0px 0px 3px');
    expect(rings.defaultLookDark).toBe('oklch(0.556 0 0 / 0.5) 0px 0px 0px 3px');
  },
};
