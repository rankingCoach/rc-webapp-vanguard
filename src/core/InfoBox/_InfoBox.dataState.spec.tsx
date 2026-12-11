import { fireEvent, render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { InfoBox } from './InfoBox';

describe('InfoBox state attributes', () => {
  it('flags data-open until dismissed', async () => {
    const { findByTestId } = render(<InfoBox testId={'ib'} title={'T'} description={'D'} dismissible={true} />);
    const root = await findByTestId('ib');
    expect(root.getAttribute('data-open')).toBe('');
    fireEvent.click(await findByTestId('info-box-cta'));
    expect(root.hasAttribute('data-open')).toBe(false);
  });
});
