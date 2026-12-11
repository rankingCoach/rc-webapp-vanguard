import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { ActionBar } from './ActionBar';

const bar = (container: HTMLElement) => container.querySelector('[data-slot="action-bar"]') as HTMLElement;

describe('ActionBar state attributes', () => {
  it('flags data-open while shown', () => {
    const hidden = render(
      <div className={'react-container'}>
        <ActionBar show={false} />
      </div>,
    );
    expect(bar(hidden.container).hasAttribute('data-open')).toBe(false);
    const shown = render(
      <div className={'react-container'}>
        <ActionBar show={true} />
      </div>,
    );
    expect(bar(shown.container).getAttribute('data-open')).toBe('');
  });
});
