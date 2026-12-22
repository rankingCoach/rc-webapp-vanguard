import type { StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Input } from '@vanguard/Input/Input';
import { Select } from '@vanguard/Select/Select';
import { expect, waitFor, within } from 'storybook/test';

import { InputBase } from './InputBase';

export default { title: 'Vanguard/InputBase/Hostless variants' };

const options = [{ key: 'pear', value: 'pear', title: 'Pear' }];
const variants = [
  { type: 'negative', mark: 'red' },
  { type: 'positive', mark: 'green' },
  { type: 'info', mark: 'blue' },
] as const;

const Fields = () => (
  <div data-testid="field-variants" style={{ display: 'grid', gap: 12, maxWidth: 340 }}>
    <style>{'[data-testid="field-variants"] *, [data-testid="field-variants"] *::placeholder { transition: none !important; }'}</style>
    <Input id="disabled-variant" disabled label="Disabled" defaultValue="Unavailable" />
    <Input
      id="error-variant"
      size="small"
      defaultValue="Out of range"
      formconfig={{ _inputRef: { current: null }, hasError: true, errors: ['Enter a valid amount'] }}
    />
    <Input
      id="readonly-variant"
      size="small"
      textFieldProps={{ InputProps: { readOnly: true } }}
      labelType="outer"
      label="Read only"
      defaultValue="10.00"
      adornment={<span data-testid="currency-mark">$</span>}
      endAdornment={<span data-testid="currency-code">USD</span>}
    />
    <Select id="compact-select" size="small" options={options} value="pear" />
    <InputBase id="grey-variant" theme="grey" label="Grey" defaultValue="Grey amount" />
    <InputBase id="grey-placeholder" theme="grey" labelType="hidden" placeholder="Grey placeholder" />
    {variants.map(({ type, mark }) => (
      <Input key={mark} id={`highlight-${mark}`} value="https://example.test" highlightUrl highlightUrlType={type} />
    ))}
  </div>
);

const setLook = (value: string | null) => {
  const { body } = document;
  const previous = body.getAttribute('data-design-language');
  if (value === null) body.removeAttribute('data-design-language');
  else body.setAttribute('data-design-language', value);
  return () => {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
  };
};

const control = (canvas: HTMLElement, id: string) => canvas.querySelector<HTMLInputElement>(`#${id}`)!;
const field = (canvas: HTMLElement, id: string) => control(canvas, id).closest<HTMLElement>('.MuiOutlinedInput-root')!;
const outline = (canvas: HTMLElement, id: string) => field(canvas, id).querySelector('fieldset')!;

export const DefaultLookVariants: StoryObj = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const restoreLook = setLook('default');
    return () => {
      restoreLook();
      restoreTheme();
    };
  },
  render: () => (
    <>
      <Fields />
      <span data-testid="foreground" style={{ color: 'var(--vgk-role-fg)', borderColor: 'var(--vgk-role-fg-muted)' }} />
      <span data-testid="outlines" style={{
        color: 'var(--vgk-field-disabled-border-color, var(--vgk-field-border-color, transparent))',
        borderColor: 'var(--vgk-field-error-border-color, transparent)',
      }} />
      <span data-testid="field-shadow" style={{ boxShadow: 'var(--vgk-field-shadow, var(--vgk-ground-field-shadow))' }} />
      <span data-testid="grey-ground" style={{ color: 'var(--vgk-role-surface)', backgroundColor: 'var(--vgk-role-surface-variant)' }} />
      <span data-testid="highlight-backgrounds" style={{
        color: 'var(--vgk-role-err-soft)',
        backgroundColor: 'var(--vgk-role-ok-soft)',
        borderColor: 'var(--vgk-role-selected)',
      }} />
    </>
  ),
  play: async ({ canvasElement: canvas }) => {
    const tests = within(canvas);
    const disabled = control(canvas, 'disabled-variant');
    const readonly = control(canvas, 'readonly-variant');
    const grey = control(canvas, 'grey-variant');
    const greyContainer = grey.closest('.vanguard-input-grey')!;
    const marks = await waitFor(() => {
      const entries = variants.map(({ mark }) => control(canvas, `highlight-${mark}`)
        .closest('.vanguard-input')!.querySelector(`.vanguard-input-mark-${mark}`));
      expect(entries.every(Boolean)).toBe(true);
      return entries as HTMLElement[];
    });
    const text = tests.getByTestId('foreground');
    const borders = tests.getByTestId('outlines');
    const surfaces = tests.getByTestId('grey-ground');
    const highlights = tests.getByTestId('highlight-backgrounds');
    const disabledField = field(canvas, 'disabled-variant');
    const readonlyField = field(canvas, 'readonly-variant');
    await userEvent.hover(disabledField);
    expect(disabled).toBeDisabled();
    expect(readonly).toHaveAttribute('readonly');
    expect(readonlyField).toContainElement(tests.getByTestId('currency-mark'));
    expect(readonlyField).toContainElement(tests.getByTestId('currency-code'));

    const paints = readPresetStyles(() => ({
      disabledInk: getComputedStyle(disabled).webkitTextFillColor === getComputedStyle(text).borderColor,
      disabledBorder: getComputedStyle(outline(canvas, 'disabled-variant')).borderTopColor === getComputedStyle(borders).color,
      disabledShadow: getComputedStyle(disabledField).boxShadow === getComputedStyle(tests.getByTestId('field-shadow')).boxShadow,
      errorBorder: getComputedStyle(outline(canvas, 'error-variant')).borderTopColor === getComputedStyle(borders).borderColor,
      readonlyInk: getComputedStyle(readonly).color === getComputedStyle(text).color,
      selectInk: getComputedStyle(control(canvas, 'compact-select')).color === getComputedStyle(text).color,
      greyInk: getComputedStyle(grey).color === getComputedStyle(text).color,
      greyPlaceholder: getComputedStyle(control(canvas, 'grey-placeholder'), '::placeholder').color === getComputedStyle(text).borderColor,
      greyControl: getComputedStyle(field(canvas, 'grey-variant')).backgroundColor === getComputedStyle(surfaces).color,
      greyGround: getComputedStyle(greyContainer).backgroundColor === getComputedStyle(surfaces).backgroundColor,
      highlights: marks.map((mark) => getComputedStyle(mark).backgroundColor),
      highlightRoles: [
        getComputedStyle(highlights).color,
        getComputedStyle(highlights).backgroundColor,
        getComputedStyle(highlights).borderTopColor,
      ],
    }));

    for (const { highlights: actual, highlightRoles: expected, ...fieldPaint } of [paints.defaultLookLight, paints.defaultLookDark]) {
      expect.soft(fieldPaint).toEqual({
        disabledInk: true, disabledBorder: true, disabledShadow: true, errorBorder: true, readonlyInk: true,
        selectInk: true, greyInk: true, greyPlaceholder: true, greyControl: true, greyGround: true,
      });
      expect.soft(actual).toEqual(expected);
    }
  },
};

export const ClassicFieldBaseline: StoryObj = {
  globals: { theme: 'light' },
  beforeEach: () => setLook(null),
  render: () => <Fields />,
  play: ({ canvasElement: canvas }) => {
    const root = field(canvas, 'readonly-variant');
    const readonly = control(canvas, 'readonly-variant');
    const disabledOutline = getComputedStyle(outline(canvas, 'disabled-variant'));
    const normal = getComputedStyle(field(canvas, 'disabled-variant'));
    const probe = document.createElement('span');
    canvas.appendChild(probe);
    const resolve = (value: string) => {
      probe.style.color = value;
      return getComputedStyle(probe).color;
    };
    try {
      expect(readonly).toHaveAttribute('readonly');
      expect(root).toHaveClass('MuiInputBase-adornedStart', 'MuiInputBase-adornedEnd');
      expect(getComputedStyle(readonly).color).toBe(resolve('var(--fn-fg)'));
      expect(getComputedStyle(readonly).fontSize).toBe('13px');
      expect(getComputedStyle(within(canvas).getByTestId('currency-mark')).marginLeft).toBe('10px');
      expect(normal.backgroundColor).toBe(resolve('var(--fn-bg)'));
      expect(normal.opacity).toBe('0.4');
      expect(disabledOutline.backgroundColor).toBe(resolve('var(--fn-bg-disabled)'));
      expect(disabledOutline.borderTopColor).toBe(resolve('var(--fn-brd-gl)'));
      expect(getComputedStyle(field(canvas, 'error-variant')).boxShadow).toContain(resolve('var(--e500)'));
    } finally {
      probe.remove();
    }
  },
};

export const LegacyOutlinedShapes: StoryObj = {
  beforeEach: DefaultLookVariants.beforeEach,
  render: () => (
    <>
      {[
        { id: 'legacy-disabled', state: 'Mui-disabled', variant: 'grey' },
        { id: 'legacy-focus', state: 'Mui-focused', variant: 'small' },
        { id: 'legacy-error', state: 'Mui-error', variant: 'small' },
        { id: 'legacy-hover', state: '', variant: 'small' },
      ].map(({ id, state, variant }) => (
        <div key={id} className={`vanguard-input vanguard-input-${variant}`}>
          <div className={`MuiOutlinedInput-root ${state}`} style={{ transition: 'none' }}>
            <input id={id} aria-label={id} className="MuiOutlinedInput-input" disabled={state === 'Mui-disabled'} />
            <fieldset />
          </div>
        </div>
      ))}
      <span data-testid="legacy-surface" style={{ backgroundColor: 'var(--vgk-role-surface)', borderColor: 'var(--vgk-role-surface-variant)' }} />
      <span data-testid="legacy-states" style={{ color: 'var(--vgk-role-err-fg)', borderColor: 'var(--vgk-role-ring-color)' }} />
    </>
  ),
  play: async ({ canvasElement: canvas }) => {
    const tests = within(canvas);
    const surface = tests.getByTestId('legacy-surface');
    const states = tests.getByTestId('legacy-states');
    await userEvent.hover(control(canvas, 'legacy-hover'));
    const paints = readPresetStyles(() => ({
      ground: getComputedStyle(field(canvas, 'legacy-disabled')).backgroundColor === getComputedStyle(surface).backgroundColor,
      disabled: getComputedStyle(outline(canvas, 'legacy-disabled')).backgroundColor === getComputedStyle(surface).borderTopColor,
      focus: getComputedStyle(field(canvas, 'legacy-focus')).boxShadow.includes(getComputedStyle(states).borderTopColor),
      error: getComputedStyle(field(canvas, 'legacy-error')).boxShadow.includes(getComputedStyle(states).color),
      hover: getComputedStyle(field(canvas, 'legacy-hover')).backgroundImage.startsWith('linear-gradient('),
    }));
    const wanted = { ground: true, disabled: true, focus: true, error: true, hover: true };
    expect.soft(paints.defaultLookLight).toEqual(wanted);
    expect(paints.defaultLookDark).toEqual(wanted);
  },
};
