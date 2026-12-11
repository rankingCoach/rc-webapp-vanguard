import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, test } from 'vitest';
import { LocationCategoriesList } from './LocationCategoriesList';

describe('LocationCategoriesList component tests', () => {
  test('should render', async () => {
    render(<LocationCategoriesList categories={{ objectType: '' }} />);
  });
});
