import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import { describe, expect, it } from 'vitest';
import { FreshDot } from './FreshDot';

describe('FreshDot', () => {
  it('is read as New', () => {
    render(<FreshDot testId="dot" />);
    expect(screen.getByRole('img', { name: 'New' })).toBe(screen.getByTestId('dot'));
  });

  it('takes another name when the screen needs one', () => {
    render(<FreshDot accessibleLabel="Not opened yet" />);
    expect(screen.getByRole('img', { name: 'Not opened yet' })).toBeInTheDocument();
  });
});
