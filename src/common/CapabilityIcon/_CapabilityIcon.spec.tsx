import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CapabilityIcon } from './CapabilityIcon';

describe('CapabilityIcon', () => {
  it('renders the supplied decorative mark at the default size', () => {
    render(<CapabilityIcon capability="FILES" mark={<svg data-testid="product-mark" />} />);

    const icon = screen.getByTestId('capability-icon-files');
    expect(icon).toContainElement(screen.getByTestId('product-mark'));
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon).toHaveStyle({ width: '12px', height: '12px' });
  });

  it('honors explicit size and test ID', () => {
    render(<CapabilityIcon capability="MAIL" mark={<svg />} size={20} testId="email-mark" />);

    expect(screen.getByTestId('email-mark')).toHaveStyle({ width: '20px', height: '20px' });
  });
});
