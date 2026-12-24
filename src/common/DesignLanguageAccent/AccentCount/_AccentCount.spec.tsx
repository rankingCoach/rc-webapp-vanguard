import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import { Text } from '@vanguard/Text/Text';
import { describe, expect, it } from 'vitest';
import { AccentCount } from './AccentCount';

describe('AccentCount', () => {
  it('renders nothing for 0', () => {
    render(<AccentCount count={0} testId="count" />);
    expect(screen.queryByTestId('count')).toBeNull();
  });

  it('reads the bare number without an accessible text', () => {
    render(<AccentCount count={3} testId="count" />);
    expect(screen.getByText('3').closest('[aria-hidden]')).toBeNull();
  });

  it('reads the accessible text in place of the number', () => {
    render(<AccentCount count={2} accessibleText={<Text translate={false}>{'2 suggestions'}</Text>} testId="count" />);
    expect(screen.getByText('2 suggestions')).toBeInTheDocument();
    expect(screen.getByText('2').closest('[aria-hidden]')).toHaveAttribute('aria-hidden', 'true');
  });
});
