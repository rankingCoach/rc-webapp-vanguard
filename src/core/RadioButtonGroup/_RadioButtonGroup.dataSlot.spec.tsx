import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { RadioButtonGroup } from './RadioButtonGroup';

describe('RadioButtonGroup data-slot', () => {
  it('slots the group root', () => {
    const { container } = render(
      <RadioButtonGroup
        name={'g'}
        value={'a'}
        options={[{ labelText: 'A', value: 'a' }]}
        setRadioValueFn={() => undefined}
      />,
    );
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe('radio-button-group');
  });
});
