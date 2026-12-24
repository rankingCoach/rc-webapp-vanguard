import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import {
  expectClassicPaint,
  readPresetStyles,
  useLook,
  withoutStorybookTheme,
} from '@test-utils/storybook-preset-styles';
import { RadioButton } from './RadioButton';

const meta = { title: 'Vanguard/RadioButton/Design Language', component: RadioButton } satisfies Meta<typeof RadioButton>;
export default meta;
type Story = StoryObj<typeof RadioButton>;

const common = {
  onChangeFn: () => undefined,
  theme: 'standard' as const,
  checked: true,
  translate: false,
};

const variants = (['standard', 'bordered', 'success'] as const).flatMap((theme) =>
  [false, true].flatMap((checked) =>
    [false, true].map((disabled) => ({
      name: `${theme} ${checked ? 'on' : 'off'}${disabled ? ' disabled' : ''}`,
      props: { theme, checked, disabled },
    })),
  ),
);

/** The empty attribute keeps the classic radio: dial, tile and label, at rest, hovered and focused. */
export const ClassicRadioButton: Story = {
  beforeEach: useLook(''),
  render: () => (
    <div className="classic-radio-story">
      <style>
        {`.classic-radio-story *, .classic-radio-story *::before, .classic-radio-story *::after {
          transition: none !important;
        }`}
      </style>
      {variants.map(({ name, props }) => (
        <div key={name} data-testid={name} style={{ margin: 12 }}>
          <RadioButton {...common} {...props} inputName={name} labelText={name} value={name} />
        </div>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const { name, props } of variants) {
      const scope = canvas.getByTestId(name);
      const label = scope.querySelector<HTMLElement>('.RadioButton-label')!;
      const dial = getComputedStyle(label.querySelector('[class^="RadioButton-label-text"]')!, '::before');
      const size = props.theme === 'success' && props.checked ? '24px' : '18px';
      await expect([dial.width, dial.height], name).toEqual([size, size]);
      await expectClassicPaint(scope, `${name} at rest`);
      // A disabled success tile takes no pointer events.
      if (!(props.theme === 'success' && props.disabled)) {
        await userEvent.hover(label);
        await expect(label.matches(':hover'), name).toBe(true);
        await expectClassicPaint(scope, `${name} hovered`);
        await userEvent.unhover(label);
      }
      if (props.disabled) continue;
      await userEvent.tab();
      const input = within(scope).getByRole('radio');
      await expect(input, name).toHaveFocus();
      await expect(input.matches(':focus-visible'), name).toBe(true);
      await expect([dial.outlineStyle, dial.outlineWidth, dial.boxShadow], name).toEqual(['solid', '2px', 'none']);
      await expect(dial.outlineColor, name).not.toBe('rgba(0, 0, 0, 0)');
      await expectClassicPaint(scope, `${name} focused`);
      // Tab skips the other nameless radios while one of them has the focus.
      input.blur();
    }
  },
};

export const ClassicRadioButtonDark: Story = { ...ClassicRadioButton, globals: { theme: 'dark' } };

/** Without a host theme the design-language accent showed most: Classic has no dial colour of its own. */
export const ClassicRadioButtonHostless: Story = {
  ...ClassicRadioButton,
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const restoreLook = useLook('')();
    return () => {
      restoreLook();
      restoreTheme();
    };
  },
};

export const ClassicRadioButtonHostlessDark: Story = { ...ClassicRadioButtonHostless, globals: { theme: 'dark' } };

/** The default look has the accent when selected and a focus ring instead of the outline. */
export const CheckedAccentAndLabelFocus: Story = {
  beforeEach: useLook('default'),
  render: () => (
    <>
      <div style={{ '--fn-bg-cta': 'initial', '--fn-bg-cta-hov': 'initial' } as CSSProperties}>
        <RadioButton {...common} inputName="accent" labelText="Accent" value="accent" />
      </div>
      <div style={{ '--fn-bg-cta': '#123456' } as CSSProperties}>
        <RadioButton {...common} inputName="themed" labelText="Themed" value="themed" />
      </div>
      <span data-testid="reference" style={{ color: 'var(--vgk-role-accent)', boxShadow: 'var(--vgk-role-ring)' }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const accent = canvas.getByText('Accent');
    const dial = (label: HTMLElement) => getComputedStyle(label.closest('.RadioButton-label-text')!, '::before');
    const reference = getComputedStyle(canvas.getByTestId('reference'));
    await expect(dial(accent).borderTopColor).toBe(reference.color);
    await expect(dial(canvas.getByText('Themed')).borderTopColor).toBe('rgb(18, 52, 86)');

    await userEvent.tab();
    await expect(canvas.getByRole('radio', { name: 'Accent' })).toHaveFocus();
    await waitFor(() => {
      expect(dial(accent).boxShadow).toBe(reference.boxShadow);
      expect(dial(accent).outlineStyle).toBe('solid');
    });
  },
};

export const PresetRing: Story = {
  render: () => (
    <div id="radio-presets">
      <style>{'#radio-presets .RadioButton-label-text::before { transition: none }'}</style>
      <div style={{ '--fn-brd-gl': 'initial', '--fn-bg-cta': 'initial' } as CSSProperties}>
        <RadioButton {...common} inputName="off" labelText="Unchecked" checked={false} value="off" />
        <RadioButton {...common} inputName="on" labelText="Checked" value="on" />
      </div>
      <div style={{ '--fn-brd-gl': '#123456', '--fn-bg-cta': '#654321' } as CSSProperties}>
        <RadioButton {...common} inputName="themed-off" labelText="Themed unchecked" checked={false} value="themed-off" />
        <RadioButton {...common} inputName="themed-on" labelText="Themed checked" value="themed-on" />
      </div>
    </div>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const dial = (label: string) => getComputedStyle(canvas.getByText(label).closest('.RadioButton-label-text')!, '::before');
    const current = () => {
      const off = dial('Unchecked');
      const on = dial('Checked');
      return {
        off: [off.width, off.height, off.borderTopWidth, off.borderTopStyle],
        offColor: off.borderTopColor,
        on: [on.width, on.height, on.borderTopWidth, on.borderTopStyle],
        dot: on.backgroundImage.includes('4px') && on.backgroundImage.includes(on.borderTopColor),
        themed: [dial('Themed unchecked').borderTopColor, dial('Themed checked').borderTopColor],
      };
    };
    const baseline = {
      off: ['18px', '18px', '0px', 'none'],
      on: ['18px', '18px', '0px', 'none'],
      dot: false,
      themed: ['rgb(18, 52, 86)', 'rgb(101, 67, 33)'],
    };
    const defaultLook = {
      off: ['16px', '16px', '1px', 'solid'],
      on: ['16px', '16px', '1px', 'solid'],
      dot: true,
    };
    expect(readPresetStyles(current)).toEqual({
      designLanguageLight: { ...baseline, offColor: 'rgb(38, 51, 73)' },
      designLanguageDark: { ...baseline, offColor: 'rgb(246, 249, 252)' },
      defaultLookLight: {
        ...defaultLook,
        offColor: 'oklab(0.590803 -0.00385411 -0.0234963)',
        themed: ['oklab(0.31952 -0.0143716 -0.0543552)', 'rgb(101, 67, 33)'],
      },
      defaultLookDark: {
        ...defaultLook,
        offColor: 'oklab(0.982758 -0.00168043 -0.00422043 / 0.6175)',
        themed: ['oklab(0.68297 -0.0115552 -0.033465)', 'rgb(101, 67, 33)'],
      },
    });
  },
};

export const HostlessDialShadowAndFocus: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div id="radio-hostless-shadow">
      <style>{'#radio-hostless-shadow .RadioButton-label-text::before { transition: none }'}</style>
      <RadioButton {...common} inputName="off" labelText="Available" checked={false} value="off" />
      <RadioButton {...common} inputName="disabled" labelText="Disabled" disabled checked={false} value="disabled" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const dial = (label: string) => getComputedStyle(canvas.getByText(label).closest('.RadioButton-label-text')!, '::before');
    const resting = 'rgba(0, 0, 0, 0.05) 0px 1px 2px 0px';
    expect.soft(readPresetStyles(() => [dial('Available').boxShadow, dial('Disabled').boxShadow])).toEqual({
      designLanguageLight: ['none', 'none'],
      designLanguageDark: ['none', 'none'],
      defaultLookLight: [resting, 'none'],
      defaultLookDark: [resting, 'none'],
    });

    await userEvent.tab();
    expect(canvas.getByRole('radio', { name: 'Available' })).toHaveFocus();
    const focus = readPresetStyles(() => [dial('Available').boxShadow, dial('Available').outlineStyle]);
    for (const style of [focus.defaultLookLight, focus.defaultLookDark]) {
      expect(style[0]).not.toBe(resting);
      expect(style[0]).not.toBe('none');
      expect(style[1]).toBe('solid');
    }
  },
};

export const HostlessVariantPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div id="radio-variant-paint">
      <style>{'#radio-variant-paint *::before, #radio-variant-paint *::after { transition: none }'}</style>
      <RadioButton {...common} inputName="bordered" value="bordered" labelText="Bordered" theme="bordered" checked={false} />
      <RadioButton {...common} inputName="on" value="on" labelText="Success checked" theme="success" />
      <RadioButton {...common} inputName="off" value="off" labelText="Success unchecked" theme="success" checked={false} />
      <RadioButton {...common} inputName="disabled" value="disabled" labelText="Success disabled" theme="success" checked={false} disabled />
    </div>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const label = (name: string) => canvas.getByText(name).closest('.RadioButton-label-text, .RadioButton-label-text-success')!;
    const read = () => {
      const bordered = label('Bordered');
      const checked = label('Success checked');
      const unchecked = getComputedStyle(label('Success unchecked'), '::before');
      const disabled = getComputedStyle(label('Success disabled'), '::before');
      const checkmark = getComputedStyle(checked, '::after');
      const checkedTile = getComputedStyle(checked.closest('[data-slot="radio-button"]')!);
      return {
        bordered: [getComputedStyle(bordered.closest('[data-slot="radio-button"]')!).borderTopColor,
          getComputedStyle(bordered, '::before').backgroundColor],
        checked: [checkedTile.borderTopColor, checkmark.borderBottomColor, checkmark.borderRightColor],
        checkedTile: checkedTile.backgroundColor,
        checkedDot: getComputedStyle(checked, '::before').backgroundColor,
        unchecked: [unchecked.backgroundColor, unchecked.borderTopColor],
        disabled: [disabled.backgroundColor, disabled.borderTopColor],
      };
    };
    const paint = readPresetStyles(read);
    for (const [actual, surface, variant, line, success] of [
      [paint.defaultLookLight, 'oklch(1 0 0)', 'oklch(0.97 0 0)', 'oklch(0.922 0 0)', 'rgb(19, 122, 42)'],
      [paint.defaultLookDark, 'oklch(0.205 0 0)', 'oklch(0.269 0 0)', 'oklch(1 0 0 / 0.1)', 'rgb(54, 195, 79)'],
    ] as const) {
      expect(actual.bordered).toEqual([line, surface]);
      expect(actual.checked).toEqual([success, success, success]);
      expect(actual.unchecked).toEqual([variant, line]);
      expect(actual.disabled).toEqual([variant, variant]);
      expect(actual.checkedTile).not.toBe('rgba(0, 0, 0, 0)');
      expect(actual.checkedDot).not.toBe('rgba(0, 0, 0, 0)');
    }

    const wrapper = canvasElement.querySelector<HTMLElement>('#radio-variant-paint')!;
    for (const [name, value] of Object.entries({
      '--fn-brd-gl': '#123456', '--fn-bg-surface': '#234567', '--fn-bg-var': '#345678', '--s500': '#456789', '--s100': '#56789a',
    })) wrapper.style.setProperty(name, value);
    const hosted = readPresetStyles(read);
    expect(hosted.defaultLookLight).toEqual(hosted.designLanguageLight);
    expect(hosted.defaultLookDark).toEqual(hosted.designLanguageDark);
  },
};

export const StandardDisabledRings: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div id="standard-radio-rings">
      <style>{'#standard-radio-rings *::before { transition: none }'}</style>
      <RadioButton {...common} inputName="off" labelText="Available ring" value="off" checked={false} />
      <RadioButton {...common} inputName="on" labelText="Selected ring" value="on" />
      <RadioButton {...common} inputName="disabled-off" labelText="Disabled off" value="disabled-off" disabled checked={false} />
      <RadioButton {...common} inputName="disabled-on" labelText="Disabled on" value="disabled-on" disabled />
      <span data-testid="disabled-ring-roles" style={{
        borderColor: 'var(--vgk-radio-button-outline-color)',
        color: 'var(--vgk-radio-button-checked-ink)',
        backgroundImage: 'var(--vgk-radio-button-checked-dot)',
      }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const names = ['Available ring', 'Selected ring', 'Disabled off', 'Disabled on'];
    const label = (name: string) => canvas.getByText(name).closest<HTMLElement>('.RadioButton-label-text')!;
    const read = () => {
      const roles = getComputedStyle(canvas.getByTestId('disabled-ring-roles'));
      const rings = names.map((name) => {
        const node = label(name);
        const ring = getComputedStyle(node, '::before');
        return {
          borderWidth: ring.borderTopWidth,
          stroke: ring.borderTopColor,
          size: [ring.width, ring.height],
          dot: ring.backgroundImage,
          cursor: ring.cursor,
          opacity: getComputedStyle(node.closest('label')!).opacity,
        };
      });
      const expected = {
        borderWidth: '1px',
        stroke: roles.borderTopColor,
        size: rings[0].size,
        dot: 'none',
        cursor: 'not-allowed',
        opacity: '0.5',
      };
      return { rings, expected: [expected, { ...expected, dot: roles.backgroundImage }] };
    };
    const normal = readPresetStyles(read);
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      expect.soft(normal[scheme].rings.slice(2)).toEqual(normal[scheme].expected);
      for (const { borderWidth } of normal[scheme].rings.slice(0, 2)) expect.soft(borderWidth).toBe('1px');
    }
    await userEvent.hover(label('Selected ring'));
    const hovered = readPresetStyles(read);
    expect(hovered.defaultLookLight.rings[1].borderWidth).toBe('1px');
    expect(hovered.defaultLookDark.rings[1].borderWidth).toBe('1px');

    const host = canvasElement.querySelector<HTMLElement>('#standard-radio-rings')!;
    host.style.setProperty('--fn-brd-gl', '#123456');
    host.style.setProperty('--fn-bg-cta', '#654321');
    const hosted = readPresetStyles(read);
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      const [off, on] = hosted[scheme].rings.slice(2);
      expect(off.stroke).toBe('rgb(18, 52, 86)');
      expect(on.stroke).toBe(off.stroke);
      expect(on.dot).toContain('rgb(101, 67, 33)');
    }
    for (const scheme of ['designLanguageLight', 'designLanguageDark'] as const) {
      for (const { borderWidth, stroke, dot, opacity } of hosted[scheme].rings.slice(2)) {
        expect([borderWidth, stroke, dot, opacity]).toEqual(['5px', 'rgb(18, 52, 86)', 'none', '1']);
      }
    }

    host.style.setProperty('--fn-bg-cta-hov', '#abcdef');
    await userEvent.hover(label('Disabled on'));
    expect(label('Disabled on').matches(':hover')).toBe(true);
    const hoveredDisabled = readPresetStyles(read);
    expect(hoveredDisabled.defaultLookLight.rings[3]).toEqual(hosted.defaultLookLight.rings[3]);
    expect(hoveredDisabled.defaultLookDark.rings[3]).toEqual(hosted.defaultLookDark.rings[3]);
  },
};
