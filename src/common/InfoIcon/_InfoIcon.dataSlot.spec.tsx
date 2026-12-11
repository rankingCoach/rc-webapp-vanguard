import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { InfoIcon } from './InfoIcon';

describe('InfoIcon data-slot contract', () => {
  it('slots the icon trigger', () => {
    const { container } = render(<InfoIcon message={'Help'} testId={'info'} />);
    const root = container.querySelector('[data-slot="info-icon"]');
    expect(root?.tagName).toBe('SPAN');
    expect(root?.getAttribute('data-testid')).toBe('info');
  });
});
