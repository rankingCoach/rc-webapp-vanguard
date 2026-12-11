import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, test } from 'vitest';

import { InfoText } from './InfoText';

describe('InfoText component tests', () => {
  test('should render', async () => {
    render(<InfoText />);
  });
});
