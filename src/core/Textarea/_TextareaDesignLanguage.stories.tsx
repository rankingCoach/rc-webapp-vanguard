import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import type { CSSProperties } from 'react';
import { expect } from 'storybook/test';

import { Textarea } from './Textarea';

export const CounterInsideField: StoryObj<typeof Textarea> = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => (
    <div style={{ '--fn-fg-light': '#465768' } as CSSProperties}>
      <Textarea id="dl-note" label="Notes" value="Some notes" counter maxLength={100} />
      <Textarea
        id="dl-note-error"
        label="Invalid notes"
        counter
        maxLength={100}
        formconfig={{ _inputRef: { current: null }, hasError: true, errors: ['Error message'] }}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const field = canvasElement.querySelector('#dl-note')!.closest('.MuiFormControl-root')!;
    const inputBox = field.querySelector('.MuiInputBase-multiline');
    const helper = field.querySelector('.MuiFormHelperText-root');
    await expect(field).toHaveStyle({ position: 'relative' });
    await expect(inputBox).toHaveStyle({ borderRadius: '20px', paddingBottom: '28px' });
    await expect(helper).toHaveStyle({ position: 'absolute', right: '16px', bottom: '8px', pointerEvents: 'none' });
    await expect(helper?.querySelector('.vanguard-input-counter')).toHaveStyle({
      fontSize: '12px',
      lineHeight: '16px',
      color: '#465768',
    });

    const errorField = canvasElement.querySelector('#dl-note-error')!.closest('.MuiFormControl-root')!;
    await expect(errorField.querySelector('.MuiFormHelperText-root')).toHaveStyle({ position: 'static' });
  },
};

export default {
  ...SbDecorator({ title: 'Vanguard/Textarea/Design language', component: Textarea }),
};
