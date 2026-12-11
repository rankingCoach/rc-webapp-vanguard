import { render, waitFor } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { Icon } from './Icon';
import { IconNames } from './IconNames';

describe('Icon test id', () => {
  it('renders no data-testid on the span or the svg without a testId', async () => {
    const { container } = render(<Icon>{IconNames.info}</Icon>);
    await waitFor(() => expect(container.querySelector('svg')).not.toBeNull());
    expect(container.querySelectorAll('[data-testid]')).toHaveLength(0);
  });

  it('puts the testId on the span and <testId>-svg on the svg', async () => {
    const { findByTestId } = render(<Icon testId={'ic'}>{IconNames.info}</Icon>);
    expect((await findByTestId('ic')).tagName).toBe('SPAN');
    expect((await findByTestId('ic-svg')).tagName.toLowerCase()).toBe('svg');
  });
});
