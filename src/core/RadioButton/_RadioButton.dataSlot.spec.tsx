import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { RadioButton } from './RadioButton';

const renderRadio = (checked: boolean, disabled?: boolean) =>
  render(
    <RadioButton
      inputName={'r'}
      value={'a'}
      labelText={'A'}
      onChangeFn={() => undefined}
      checked={checked}
      disabled={disabled}
      theme={'standard'}
    />,
  ).container.firstElementChild;

describe('RadioButton data-slot', () => {
  it('slots the root and flags checked and disabled', () => {
    const off = renderRadio(false);
    expect(off?.getAttribute('data-slot')).toBe('radio-button');
    expect(off?.hasAttribute('data-checked')).toBe(false);
    expect(off?.hasAttribute('data-disabled')).toBe(false);

    const on = renderRadio(true, true);
    expect(on?.getAttribute('data-checked')).toBe('');
    expect(on?.getAttribute('data-disabled')).toBe('');
  });
});
