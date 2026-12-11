import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { TagList } from './TagList';

describe('TagList state attributes', () => {
  it('flags data-selected on active tags only', () => {
    const { container } = render(
      <TagList
        tags={[
          { id: 1, text: 'On', active: true },
          { id: 2, text: 'Off' },
        ]}
      />,
    );
    const tags = container.querySelectorAll('[data-slot="tag"]');
    expect(tags[0].getAttribute('data-selected')).toBe('');
    expect(tags[1].hasAttribute('data-selected')).toBe(false);
  });
});
