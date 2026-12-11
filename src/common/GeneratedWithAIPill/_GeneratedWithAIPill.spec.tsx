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

describe('GeneratedWithAIPill fillHeight', () => {
  const pillClasses = (element: React.ReactElement) =>
    Array.from(render(element).container.querySelector('[data-slot="generated-with-ai-pill"]')?.classList ?? []);

  it('keeps the 4.0 base pill (fit-content height) by default', () => {
    expect(pillClasses(<GeneratedWithAIPill />).some((name) => /fill-?height/i.test(name))).toBe(false);
  });

  it('adds the rc-webapp fill-height class when fillHeight is set', () => {
    expect(pillClasses(<GeneratedWithAIPill fillHeight={true} />).some((name) => /fill-?height/i.test(name))).toBe(
      true,
    );
  });
});
