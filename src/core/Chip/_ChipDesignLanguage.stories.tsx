import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps, CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Chip } from './Chip';

const meta = { title: 'Vanguard/Chip/Design Language', component: Chip, args: { label: 'Chip' } } satisfies Meta<typeof Chip>;
export default meta;
type Story = StoryObj<typeof meta>;

export const DisplayAndClickable: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => (
    <div style={{
      '--fn-bg-var': 'initial',
      '--fn-brd-gl': 'initial',
      '--button-muted-background-color': 'initial',
      '--button-muted-hover-background-color': 'initial',
    } as CSSProperties}>
      <Chip testId="display" label="Display" variant="outlined" />
      <Chip testId="action" label="Action" onClick={() => undefined} />
      <span data-testid="display-fill" style={{ backgroundColor: 'var(--vgk-role-tint)' }} />
      <span data-testid="control-fill" style={{ backgroundColor: 'var(--vgk-ground-control-fill)' }} />
      <span data-testid="hover-fill" style={{ backgroundColor: 'var(--vgk-ground-control-fill-hov)' }} />
      <span data-testid="ring" style={{ boxShadow: 'var(--vgk-role-ring)' }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const color = (id: string) => getComputedStyle(canvas.getByTestId(id)).backgroundColor;
    const action = canvas.getByRole('button', { name: 'Action' });
    const display = getComputedStyle(canvas.getByTestId('display'));
    await expect(display.borderRadius).toBe('999px');
    await expect(display.borderTopColor).toBe('rgba(0, 0, 0, 0)');
    await expect(color('display')).toBe(color('display-fill'));
    await expect(color('action')).toBe(color('control-fill'));
    await userEvent.hover(action);
    await waitFor(() => expect(color('action')).toBe(color('hover-fill')));
    await userEvent.tab();
    await expect(action).toHaveFocus();
    await waitFor(() => {
      expect(getComputedStyle(action).boxShadow).toBe(getComputedStyle(canvas.getByTestId('ring')).boxShadow);
      expect(getComputedStyle(action).outlineStyle).toBe('solid');
    });
  },
};

export const PresetBadgeMetrics: Story = {
  render: () => (
    <>
      <div style={{ '--fn-brd-gl': 'initial' } as CSSProperties}>
        <Chip testId="preset-display" label="Display" variant="outlined" />
        <Chip testId="preset-small" label="Small" size="small" />
      </div>
      <div style={{ '--fn-brd-gl': '#123456' } as CSSProperties}>
        <Chip testId="preset-themed" label="Themed" variant="outlined" />
      </div>
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const medium = canvas.getByTestId('preset-display');
    const label = canvas.getByText('Display');
    const small = canvas.getByTestId('preset-small');
    const themed = canvas.getByTestId('preset-themed');
    const metrics = () => {
      const chip = getComputedStyle(medium);
      const text = getComputedStyle(label);
      return {
        sizes: [chip.height, getComputedStyle(small).height],
        label: [text.fontSize, text.lineHeight, text.fontWeight],
        outline: [chip.borderTopWidth, chip.borderTopColor],
        themedOutline: getComputedStyle(themed).borderTopColor,
      };
    };
    const designLanguage = {
      sizes: ['32px', '24px'],
      label: ['13px', '19.5px', '400'],
      outline: ['1px', 'rgba(0, 0, 0, 0)'],
      themedOutline: 'rgb(18, 52, 86)',
    };
    const defaultLook = {
      sizes: ['22px', '20px'],
      label: ['12px', '16px', '500'],
      themedOutline: 'rgb(18, 52, 86)',
    };
    expect(readPresetStyles(metrics)).toEqual({
      designLanguageLight: designLanguage,
      designLanguageDark: designLanguage,
      defaultLookLight: { ...defaultLook, outline: ['1px', 'oklch(0.922 0 0)'] },
      defaultLookDark: { ...defaultLook, outline: ['1px', 'oklch(1 0 0 / 0.1)'] },
    });
  },
};

export const HostlessBadgeEdges: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Chip label="Filled" variant="filled" />
      <Chip label="Outlined" variant="outlined" />
      <Chip label="Small filled" variant="filled" size="small" />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const read = () => ['Filled', 'Outlined', 'Small filled'].map((title) => {
      const label = canvas.getByText(title);
      const chip = getComputedStyle(label.closest('[data-slot="chip"]')!);
      return [getComputedStyle(label).padding, chip.borderTopWidth, chip.borderTopStyle];
    });
    const legacy = [['0px 12px', '0px', 'none'], ['0px 11px', '1px', 'solid'], ['0px 8px', '0px', 'none']];
    const defaultLook = Array(3).fill(['0px 8px', '1px', 'solid']);
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: legacy, designLanguageDark: legacy,
      defaultLookLight: defaultLook, defaultLookDark: defaultLook,
    });
  },
};

const attribute = 'data-design-language';
const setLook = (look: string | null) => {
  if (look === null) document.body.removeAttribute(attribute);
  else document.body.setAttribute(attribute, look);
};
const noop = () => undefined;
const chips: ComponentProps<typeof Chip>[] = [
  { label: 'Filled' },
  { label: 'Outlined', variant: 'outlined' },
  { label: 'Small', size: 'small' },
  { label: 'Disabled', disabled: true, onClick: noop },
  { label: 'Deletable', onDelete: noop },
  { label: 'Clickable', onClick: noop },
  { label: 'Clickable outlined', variant: 'outlined', onClick: noop },
  { label: 'Clickable small deletable', size: 'small', onClick: noop, onDelete: noop },
];
const brand = {
  '--fn-bg-surface': '#fff4e0',
  '--fn-shadow': '#331100',
  '--n500': '#667755',
  '--p500': '#990099',
};
/** A theme that also names the colours the chip reads before the look's own fill and border. */
const brandWithChipColours = {
  ...brand,
  '--fn-bg-var': '#ffeecc',
  '--fn-brd-gl': '#cc9966',
  '--button-muted-background-color': '#ddeeff',
  '--button-muted-hover-background-color': '#bbccdd',
};
const palettes: Record<string, { stock?: boolean; colours: Record<string, string> }> = {
  hostless: { colours: {} },
  stock: { stock: true, colours: {} },
  brand: { colours: brand },
  brandWithChipColours: { colours: brandWithChipColours },
};
const chipPaint = (chip: Element) => {
  const { height, borderRadius, border, backgroundColor, boxShadow, backdropFilter, outline, color, opacity } =
    getComputedStyle(chip);
  const { fontSize, fontWeight, lineHeight } = getComputedStyle(chip.querySelector('[data-slot="chip-label"]')!);
  const icon = chip.querySelector('[data-slot="chip-delete"]');
  return {
    height, borderRadius, border, backgroundColor, boxShadow, backdropFilter, outline, color, opacity,
    label: [fontSize, fontWeight, lineHeight],
    icon: icon && getComputedStyle(icon).color,
  };
};

/** Reads the element in every palette and scheme, once in classic and once in the design language. */
const readBothLooks = (chip: Element) => {
  const { body, documentElement: root } = document;
  const scheme = root.getAttribute('data-color-scheme');
  const { colorScheme } = root.style;
  const classic: Record<string, ReturnType<typeof chipPaint>> = {};
  const designLanguage: typeof classic = {};
  for (const [name, { stock, colours }] of Object.entries(palettes)) {
    const restoreTheme = stock ? noop : withoutStorybookTheme();
    for (const [token, value] of Object.entries(colours)) body.style.setProperty(token, value);
    for (const next of ['light', 'dark']) {
      root.setAttribute('data-color-scheme', next);
      root.style.colorScheme = next;
      for (const [look, paints] of [[null, classic], ['', designLanguage]] as const) {
        setLook(look);
        paints[`${name} ${next}`] = chipPaint(chip);
      }
    }
    for (const token of Object.keys(colours)) body.style.removeProperty(token);
    restoreTheme();
  }
  setLook(null);
  if (scheme === null) root.removeAttribute('data-color-scheme');
  else root.setAttribute('data-color-scheme', scheme);
  root.style.colorScheme = colorScheme;
  return { classic, designLanguage };
};

/**
 * Review point "Chips": classic has no role tokens, so its fallbacks must paint what those tokens paint, at rest,
 * hovered, pressed and keyboard-focused, in both schemes, without a theme, with the stock one and with brand colours.
 */
export const ClassicPaintsTheDesignLanguage: Story = {
  beforeEach: () => {
    const previous = document.body.getAttribute(attribute);
    setLook(null);
    return () => setLook(previous);
  },
  render: () => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, padding: 24 }}>
      <style>{'.vanguard-chip { transition: none !important; }'}</style>
      {chips.map((props) => <Chip key={String(props.label)} {...props} />)}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const chipOf = (label: string) =>
      within(canvasElement).getByText(label).closest<HTMLElement>('[data-slot="chip"]')!;
    const paint = async (chip: Element, state: string) => {
      const { classic, designLanguage } = readBothLooks(chip);
      await expect({ chip: chip.textContent, state, paint: classic }).toEqual({
        chip: chip.textContent, state, paint: designLanguage,
      });
      return classic;
    };
    const rest: Record<string, Awaited<ReturnType<typeof paint>>> = {};
    for (const { label } of chips) rest[String(label)] = await paint(chipOf(String(label)), 'rest');

    // the accepted chip itself: a pill, a flat tint without a border, a clickable one with the control's fill and shadow
    const filled = rest.Filled['hostless light'];
    await expect(filled).toMatchObject({ height: '32px', borderRadius: '999px', boxShadow: 'none' });
    await expect(filled.backgroundColor).toBe('color(srgb 0.313726 0.396078 0.52549 / 0.08)');
    await expect(rest.Outlined['hostless light']).toMatchObject({
      border: '1px solid rgba(0, 0, 0, 0)', backgroundColor: filled.backgroundColor,
    });
    await expect(rest.Clickable['hostless light'].backgroundColor).toBe('color(srgb 1 1 1 / 0.72)');
    await expect(rest.Clickable['hostless light'].boxShadow).toContain('0px 4px 14px 0px');
    // a theme that names a chip fill, border or muted control fill keeps them, as in the design language
    await expect(rest.Filled['brandWithChipColours light'].backgroundColor).toBe('rgb(255, 238, 204)');
    await expect(rest.Outlined['brandWithChipColours light'].border).toBe('1px solid rgb(204, 153, 102)');
    await expect(rest.Clickable['brandWithChipColours light'].backgroundColor).toBe('rgb(221, 238, 255)');

    for (const label of ['Clickable', 'Clickable outlined', 'Clickable small deletable', 'Deletable']) {
      const chip = chipOf(label);
      const clickable = label !== 'Deletable';

      await userEvent.hover(chip);
      await expect(chip.matches(':hover')).toBe(true);
      const hovered = await paint(chip, 'hover');
      if (clickable) {
        await expect(hovered['hostless light'].backgroundColor).toBe('color(srgb 1 1 1 / 0.94)');
        await expect(hovered['brandWithChipColours light'].backgroundColor).toBe('rgb(187, 204, 221)');
      }

      const click = userEvent.click(chip, { delay: 1500 });
      await waitFor(() => expect(chip.matches(':active')).toBe(true));
      const pressed = await paint(chip, 'pressed');
      await expect(chip.matches(':active')).toBe(true);
      await click;
      // MUI's pressed shadow must not come through
      if (clickable) await expect(pressed['hostless light'].boxShadow).toBe(rest[label]['hostless light'].boxShadow);

      await userEvent.unhover(chip);
      chip.blur();
      await userEvent.keyboard('{Shift}');
      chip.focus();
      await waitFor(() => expect(chip).toHaveClass('Mui-focusVisible'));
      const focused = await paint(chip, 'focus');
      if (clickable) {
        await expect(focused['brand light'].boxShadow).toContain('rgb(153, 0, 153) 0px 0px 0px 4px');
        await expect(focused['brand light'].outline).toBe('rgba(0, 0, 0, 0) solid 2px');
      }
      chip.blur();
    }
  },
};
