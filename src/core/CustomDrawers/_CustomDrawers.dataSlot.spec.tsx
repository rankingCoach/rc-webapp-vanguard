import { render } from '@test-utils/test-utils';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MultiSelectDrawer } from './MultiSelectDrawer/MultiSelectDrawer';
import { TextEditDrawer } from './TextEditDrawer/TextEditDrawer';

// jsdom has no ResizeObserver; the autosizing textarea only needs the calls to exist.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => vi.stubGlobal('ResizeObserver', ResizeObserverStub));
afterEach(() => vi.unstubAllGlobals());

describe('CustomDrawers data-slot', () => {
  it('slots the MultiSelectDrawer root', () => {
    const { container } = render(
      <MultiSelectDrawer
        title={'t'}
        value={[]}
        options={[{ value: 'a', label: 'A' }]}
        onSave={() => undefined}
        onClose={() => undefined}
      />,
    );
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe('multi-select-drawer');
  });

  it('slots the TextEditDrawer root', () => {
    const { container } = render(
      <TextEditDrawer title={'t'} value={''} onSave={() => undefined} onClose={() => undefined} />,
    );
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe('text-edit-drawer');
  });
});
