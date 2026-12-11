import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import { expect, it } from 'vitest';
import { PercentageDisplay } from './PercentageDisplay';

it.each([
  ['large', 'heading-1', 'text-intro'],
  ['medium', 'heading-4', 'text'],
  ['small', 'text-intro', 'text-help'],
] as const)('renders the score and denominator at %s size', (size, scoreType, denominatorType) => {
  render(<PercentageDisplay percentage={42.5} size={size} />);
  expect(screen.getByText('42.5')).toHaveAttribute('data-type', scoreType);
  expect(screen.getByText('/100')).toHaveAttribute('data-type', denominatorType);
});
