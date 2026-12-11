import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { DateTimePicker } from './DateTimePicker';

describe('DateTimePicker data-slot contract', () => {
  it('slots the root that holds the date and time fields', () => {
    const { container } = render(<DateTimePicker locale={'en_US'} />);
    const root = container.querySelector('[data-slot="date-time-picker"]');
    expect(root?.tagName).toBe('DIV');
    expect(container.firstElementChild).toBe(root);
  });
});
