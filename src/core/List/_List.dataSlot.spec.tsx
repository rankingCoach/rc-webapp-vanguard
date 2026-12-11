import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { List } from './List';
import { ListShowMore } from './ListShowMore/ListShowMore';

const items = [{ content: 'a' }, { content: 'b' }, { content: 'c' }];

describe('List data-slot', () => {
  it('slots the List root', () => {
    const { container } = render(<List listElements={items} type={'none'} />);
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe('list');
  });

  it('slots the ListShowMore root', () => {
    const { container } = render(<ListShowMore listElements={items} type={'none'} limit={1} />);
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe('list-show-more');
  });
});
