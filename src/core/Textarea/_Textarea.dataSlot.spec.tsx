import { render } from '@test-utils/test-utils';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Textarea } from './Textarea';

// jsdom has no ResizeObserver; the autosizing textarea only needs the calls to exist.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => vi.stubGlobal('ResizeObserver', ResizeObserverStub));
afterEach(() => vi.unstubAllGlobals());

describe('Textarea data-slot', () => {
  it('slots the Textarea root and keeps the textarea inside', () => {
    const { container } = render(<Textarea value={''} className={'mine'} />);
    const root = container.firstElementChild;
    expect(root?.getAttribute('data-slot')).toBe('textarea');
    expect(root?.className).toContain('mine');
    expect(root?.querySelector('textarea')).not.toBeNull();
  });
});
