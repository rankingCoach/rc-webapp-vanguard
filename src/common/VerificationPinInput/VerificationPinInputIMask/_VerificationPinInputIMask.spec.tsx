import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, test } from 'vitest';
import { VerificationPinInputIMask } from './VerificationPinInputIMask';

describe('VerificationPinInputIMask component tests', () => {
  test('should render', async () => {
    render(<VerificationPinInputIMask />);
  });
});
