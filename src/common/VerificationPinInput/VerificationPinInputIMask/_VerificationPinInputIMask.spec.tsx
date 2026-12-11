import '@testing-library/jest-dom/vitest';
import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, test } from 'vitest';
import { VerificationPinInputIMask } from './VerificationPinInputIMask';

describe('VerificationPinInputIMask component tests', () => {
  test('should render', async () => {
    const { container } = render(<VerificationPinInputIMask />);
    expect(container.querySelector('input')).toBeInTheDocument();
  });

  test('the mask drives the placeholder', async () => {
    const { container } = render(<VerificationPinInputIMask pinMask={'0000'} />);
    expect(container.querySelector('input')).toHaveAttribute('placeholder', 'NNNN');
  });
});
