import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, test } from 'vitest';
import { ResellerLogo } from './ResellerLogo';

describe('ResellerLogo component tests', () => {
  test('should render', async () => {
    render(<ResellerLogo />);
  });
});
