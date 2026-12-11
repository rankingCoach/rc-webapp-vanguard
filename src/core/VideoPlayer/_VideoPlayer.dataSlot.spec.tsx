import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { VideoPlayer } from './VideoPlayer';

// video.js needs a real media element: only the wrapper element is under test here
vi.mock('videojs-youtube', () => ({}));
vi.mock('video.js', () => ({
  default: Object.assign(() => new Proxy({}, { get: () => () => undefined }), { getPlayer: () => undefined }),
}));

describe('VideoPlayer data-slot', () => {
  it('slots the player wrapper', () => {
    const { container } = render(<VideoPlayer opts={{ src: 'a.mp4' }} />);
    const root = container.firstElementChild;
    expect(root?.getAttribute('data-slot')).toBe('video-player');
    expect(root?.getAttribute('data-testid')).toBe('video-player');
  });
});
