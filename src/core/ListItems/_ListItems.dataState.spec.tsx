import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { ListItems } from './ListItems';

describe('ListItems state attributes', () => {
  it('flags data-highlighted on highlighted items only', () => {
    const { container } = render(
      <ListItems
        items={[
          { id: 'a', title: 'A', highlighted: true },
          { id: 'b', title: 'B' },
        ]}
      />,
    );
    const items = container.querySelectorAll('[data-slot="list-items-item"]');
    expect(items).toHaveLength(2);
    expect(items[0].getAttribute('data-highlighted')).toBe('');
    expect(items[1].hasAttribute('data-highlighted')).toBe(false);
  });
});
