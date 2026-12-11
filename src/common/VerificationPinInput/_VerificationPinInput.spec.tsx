import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, test } from 'vitest';
import { VerificationPinInput } from './VerificationPinInput';

describe('VerificationPinInput component tests', () => {
  test('should render', async () => {
    render(<VerificationPinInput adornment={undefined} pinMask={'000000'} />);
  });
});
