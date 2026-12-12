import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { GoogleLogo } from './GoogleLogo';

test('sizes the decorative mark independently of its optional tile', () => {
  const mark = <svg data-testid="supplied-mark" />;
  const { rerender } = render(<GoogleLogo mark={mark} />);
  expect(screen.getByTestId('google-logo')).toHaveAttribute('aria-hidden', 'true');
  expect(screen.getByTestId('supplied-mark').parentElement).toHaveStyle({ width: '20px', height: '20px' });

  rerender(<GoogleLogo mark={mark} size={25} tileSize={44} testId="connection-logo" isRound />);
  expect(screen.getByTestId('connection-logo')).toHaveStyle({ width: '44px', height: '44px' });
  expect(screen.getByTestId('supplied-mark').parentElement).toHaveStyle({ width: '25px', height: '25px' });
});
