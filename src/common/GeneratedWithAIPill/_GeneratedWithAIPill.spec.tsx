import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { GeneratedWithAIPill } from './GeneratedWithAIPill';

describe('GeneratedWithAIPill contain', () => {
  it('adds a second class only when contain is set', () => {
    const plain = render(<GeneratedWithAIPill />).container.querySelector('[data-slot="generated-with-ai-pill"]');
    const contained = render(<GeneratedWithAIPill contain={true} />).container.querySelector(
      '[data-slot="generated-with-ai-pill"]',
    );
    expect(contained?.classList.length).toBe((plain?.classList.length ?? 0) + 1);
  });
});
