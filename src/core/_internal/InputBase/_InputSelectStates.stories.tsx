import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Input } from '@vanguard/Input/Input';
import { Select } from '@vanguard/Select/Select';
import { expect, waitFor } from 'storybook/test';

export default { title: 'Vanguard/InputBase/Input and Select states' };

const options = [{ key: 'pear', value: 'pear', title: 'Pear' }];
const smallShadow = 'rgba(0, 0, 0, 0.05) 0px 1px 2px 0px';

export const HostlessDisabledAndInvalid: StoryObj = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'shadcn');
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
          paints.shadcnLight,
          'oklch(0.922 0 0)',
          'oklch(0.577 0.245 27.325)',
          'oklch(0.577 0.245 27.325 / 0.2)',
        ],
        [
          'dark',
          paints.shadcnDark,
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
            pointerEvents: kind === 'input' ? 'none' : 'auto',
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
