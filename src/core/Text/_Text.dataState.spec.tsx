import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { Text, TextTypes } from './Text';

describe('Text state attributes', () => {
  it.each([TextTypes.text, TextTypes.heading2, TextTypes.display1])('flags data-disabled (%s)', (type) => {
    const off = render(<Text type={type}>a</Text>).container.querySelector('[data-slot="text"]');
    expect(off?.hasAttribute('data-disabled')).toBe(false);
    const on = render(
      <Text type={type} disabled={true}>
        a
      </Text>,
    ).container.querySelector('[data-slot="text"]');
    expect(on?.getAttribute('data-disabled')).toBe('');
  });
});
