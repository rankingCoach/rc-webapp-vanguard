import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { RichTextEditor } from './RichTextEditor';

vi.mock('@vanguard/LottieAnimationLoader/LottieAnimationLoader', () => ({ LottieAnimationLoader: () => null }));

describe('RichTextEditor data-slot', () => {
  it('slots the editor root', () => {
    const { container } = render(<RichTextEditor id={'rte'} />);
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe('rich-text-editor');
  });
});
