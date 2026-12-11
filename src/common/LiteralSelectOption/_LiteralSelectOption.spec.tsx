import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { LiteralSelectOption } from './LiteralSelectOption';

describe('LiteralSelectOption', () => {
  it('renders the title as literal text, markup escaped', () => {
    const { container } = render(
      <LiteralSelectOption key={'k'} title={'<b>Bold & co</b>'} value={'x'} selectedItem={null} />,
    );
    expect(container.querySelector('b')).toBeNull();
    expect(container.textContent).toContain('Bold');
  });
});
