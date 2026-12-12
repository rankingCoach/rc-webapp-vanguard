import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';

import { InputBase } from './InputBase';

const ground = {
  '--dl-control-fill': '#ecf3fa',
  '--dl-control-fill-hov': '#dce8f4',
  '--dl-field-shadow': '0 1px 3px rgb(46, 61, 76)',
  '--buttons-border-radius': '17px',
  '--fn-bg-surface': '#fff',
  '--e500': '#aa0050',
} as CSSProperties;

export const FieldStates: StoryObj<typeof InputBase> = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => (
    <div style={ground}>
      <InputBase id="dl-field" label="Name" labelType="static" />
      <InputBase id="dl-disabled" label="Disabled" disabled />
      <InputBase id="dl-small" label="Small" size="small" />
      <InputBase
        id="dl-error"
        label="Error"
        formconfig={{ _inputRef: { current: null }, hasError: true, errors: ['Error message'] }}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText(/^Name/);
    const outline = input.closest('.MuiOutlinedInput-root')!;
    const border = outline.querySelector('fieldset');

    await expect(outline).toHaveStyle({ borderRadius: '17px', backgroundColor: '#ecf3fa' });
    await expect(getComputedStyle(border!).borderTopColor).toBe('rgba(0, 0, 0, 0)');
    const label = canvasElement.querySelector('#dl-field-label')!;
    await expect(getComputedStyle(label).backgroundColor).toMatch(/^(rgba\(0, 0, 0, 0\)|color\(srgb 0 0 0 \/ 0\))$/);
    await expect(getComputedStyle(outline).boxShadow).toBe('rgb(46, 61, 76) 0px 1px 3px 0px');

    const disabled = canvas.getByLabelText(/^Disabled/).closest('.MuiOutlinedInput-root');
    await expect(disabled).toHaveStyle({ boxShadow: 'none' });
    const disabledBorder = getComputedStyle(disabled!.querySelector('fieldset')!);
    await expect(disabledBorder.borderTopColor).toBe('rgba(0, 0, 0, 0)');
    await expect(disabledBorder.backgroundColor).toBe('rgba(0, 0, 0, 0)');
    await expect(canvas.getByLabelText(/^Small/).closest('.MuiOutlinedInput-root')).toHaveStyle({ borderRadius: '4px' });

    const error = canvas.getByLabelText(/^Error/).closest('.MuiOutlinedInput-root')!;
    await expect(error).toHaveStyle({ backgroundColor: '#fff' });
    await expect(getComputedStyle(error).boxShadow).toContain('rgb(170, 0, 80) 0px 0px 0px 4px');

    const body = document.body;
    body.style.setProperty('--vgk-field-fill', '#ceceda');
    body.style.setProperty('--vgk-field-radius', '31px');
    try {
      await waitFor(() => expect(outline).toHaveStyle({ backgroundColor: '#ceceda', borderRadius: '17px' }));
    } finally {
      body.style.removeProperty('--vgk-field-fill');
      body.style.removeProperty('--vgk-field-radius');
    }

    await userEvent.hover(input);
    await waitFor(() => expect(outline).toHaveStyle({ backgroundColor: '#dce8f4' }));
    await userEvent.click(input);
    await waitFor(() => expect(outline).toHaveStyle({ backgroundColor: '#fff', outlineStyle: 'solid' }));
    await expect(getComputedStyle(outline).boxShadow).not.toBe('none');
  },
};

export default {
  ...SbDecorator({ title: 'Vanguard/InputBase/Design language', component: InputBase }),
};
