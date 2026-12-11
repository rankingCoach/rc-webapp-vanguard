import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, test } from 'vitest';
import { LocationServiceAreasList } from './LocationServiceAreasList';

describe('LocationServiceAreasList component tests', () => {
  test('should render', async () => {
    render(<LocationServiceAreasList />);
  });
});
