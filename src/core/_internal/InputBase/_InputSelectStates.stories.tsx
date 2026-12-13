import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Input } from '@vanguard/Input/Input';
import { Select } from '@vanguard/Select/Select';
import { expect, fn, waitFor, within } from 'storybook/test';

export default { title: 'Vanguard/InputBase/Input and Select states' };

const options = [{ key: 'pear', value: 'pear', title: 'Pear' }];
const smallShadow = 'rgba(0, 0, 0, 0.05) 0px 1px 2px 0px';

type DisabledInputClickArgs = {
  onAncestorClick: ReturnType<typeof fn>;
  onInputClick: ReturnType<typeof fn>;
};

export const DisabledInputInsideClickableRow: StoryObj<DisabledInputClickArgs> = {
  args: { onAncestorClick: fn(), onInputClick: fn() },
  render: ({ onAncestorClick, onInputClick }) => (
    <div onClick={onAncestorClick}>
      <Input disabled defaultValue="Disabled" onClick={onInputClick} />
    </div>
  ),
  play: async ({ args, canvasElement }) => {
    const { page } = await import('vitest/browser');
    const input = within(canvasElement).getByDisplayValue('Disabled');
    expect(input).toBeDisabled();
    const { body } = document;
    const previousLook = body.getAttribute('data-design-language');
    const clicks = [];
    try {
      for (const look of ['classic', 'default']) {
        if (look === 'classic') body.removeAttribute('data-design-language');
        else body.setAttribute('data-design-language', look);
        args.onAncestorClick.mockClear();
        args.onInputClick.mockClear();
        await page.elementLocator(input).click({ force: true });
        clicks.push({
          look,
          ancestor: args.onAncestorClick.mock.calls.length,
          input: args.onInputClick.mock.calls.length,
        });
      }
    } finally {
      if (previousLook === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previousLook);
    }
    expect(clicks).toEqual([
      { look: 'classic', ancestor: 0, input: 0 },
      { look: 'default', ancestor: 0, input: 0 },
    ]);
  },
};

export const HostlessDisabledAndInvalid: StoryObj = {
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
    <div data-field-state-probes style={{ maxWidth: 350 }}>
      <style>{'[data-field-state-probes] * { transition: none !important; }'}</style>
      <Input id="audit-input-disabled" disabled defaultValue="Disabled" />
      <Input id="audit-input-both" disabled defaultValue="Invalid" textFieldProps={{ error: true }} />
      <Input
        id="audit-input-invalid"
        defaultValue="Invalid"
        textFieldProps={{ error: true, helperText: 'Invalid value' }}
      />
      <Select id="audit-select-disabled" options={options} value="pear" disabled />
      <Select id="audit-select-both" options={options} value="pear" disabled textFieldProps={{ error: true }} />
      <Select
        id="audit-select-invalid"
        options={options}
        value="pear"
        textFieldProps={{ error: true, helperText: 'Invalid choice' }}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const { userEvent } = await import('vitest/browser');
    expect(getComputedStyle(document.body).getPropertyValue('--e500').trim()).toBe('');

    const actual: Record<string, unknown> = {};
    const expected: Record<string, unknown> = {};
    for (const kind of ['input', 'select']) {
      const field = (state: string) => {
        const control = canvasElement.querySelector<HTMLElement>(`#audit-${kind}-${state}`)!;
        const shell = control.closest<HTMLElement>('.MuiOutlinedInput-root')!;
        return { control, shell, edge: shell.querySelector('fieldset')! };
      };
      const disabled = field('disabled');
      const both = field('both');
      const invalid = field('invalid');
      const helper = invalid.shell.parentElement!.querySelector('.MuiFormHelperText-root')!;
      expect(both.control).toHaveAttribute('aria-invalid', 'true');
      await userEvent.tab();
      invalid.control.focus({ preventScroll: true });
      await waitFor(() => expect(invalid.shell).toHaveClass('Mui-focused'));
      expect(invalid.control.matches(':focus-visible')).toBe(true);

      const paints = readPresetStyles(() => ({
        disabled: {
          opacity: getComputedStyle(disabled.shell).opacity,
          shadow: getComputedStyle(disabled.shell).boxShadow,
          cursor: getComputedStyle(disabled.control).cursor,
          pointerEvents: getComputedStyle(disabled.control).pointerEvents,
          edge: getComputedStyle(disabled.edge).borderTopColor,
        },
        disabledInvalidEdge: getComputedStyle(both.edge).borderTopColor,
        focusedInvalidShadow: getComputedStyle(invalid.shell).boxShadow,
        helperInk: getComputedStyle(helper).color,
      }));

      for (const [scheme, paint, inputEdge, destructive, ring] of [
        [
          'light',
          paints.defaultLookLight,
          'oklch(0.922 0 0)',
          'oklch(0.577 0.245 27.325)',
          'oklch(0.577 0.245 27.325 / 0.2)',
        ],
        [
          'dark',
          paints.defaultLookDark,
          'oklch(1 0 0 / 0.15)',
          'oklch(0.704 0.191 22.216)',
          'oklch(0.704 0.191 22.216 / 0.4)',
        ],
      ] as const) {
        const sample = `${kind} ${scheme}`;
        actual[sample] = paint;
        expected[sample] = {
          disabled: {
            opacity: '0.5',
            shadow: smallShadow,
            cursor: 'not-allowed',
            pointerEvents: 'auto',
            edge: inputEdge,
          },
          disabledInvalidEdge: destructive,
          focusedInvalidShadow: `${ring} 0px 0px 0px 3px, ${smallShadow}`,
          helperInk: destructive,
        };
      }
    }
    expect(actual).toEqual(expected);

    const fixture = canvasElement.querySelector<HTMLElement>('[data-field-state-probes]')!;
    fixture.style.setProperty('--e500', 'rgb(105, 40, 50)');
    try {
      const helpers = [...fixture.querySelectorAll('.MuiFormHelperText-root.Mui-error')].filter((helper) =>
        helper.textContent?.startsWith('Invalid'),
      );
      expect(helpers).toHaveLength(2);
      for (const helper of helpers) {
        expect(getComputedStyle(helper).color).toBe('rgb(105, 40, 50)');
      }
    } finally {
      fixture.style.removeProperty('--e500');
    }
  },
};
