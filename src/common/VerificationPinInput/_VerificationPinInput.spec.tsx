import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, test } from 'vitest';
import { VerificationPinInput } from './VerificationPinInput';

describe('VerificationPinInput component tests', () => {
  test('should render', async () => {
    render(<VerificationPinInput adornment={undefined} pinMask={'000000'} />);
    expect(screen.getByPlaceholderText('NNNNNN')).toBeInTheDocument();
  });
});
