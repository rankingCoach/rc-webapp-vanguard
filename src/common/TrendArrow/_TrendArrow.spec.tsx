import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@vanguard/TrendIndicator/TrendIndicator', () => ({
  TrendIndicator: (props: { higherIsBetter?: boolean }) => (
    <i data-testid="glyph" data-higher-is-better={String(props.higherIsBetter)} />
  ),
  TrendDelta: (props: { higherIsBetter?: boolean }) => (
    <i data-testid="glyph" data-higher-is-better={String(props.higherIsBetter)} />
  ),
}));

import TrendArrow, { TrendDelta } from './TrendArrow';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe('trend arrow accessible label', () => {
  it.each([
    ['a rising metric', 10, 5, true, 'Improved'],
    ['a falling metric', 5, 10, true, 'Worsened'],
    ['a rank that improved (2 → 1, lower is better)', 1, 2, false, 'Improved'],
    ['a rank that worsened (1 → 2, lower is better)', 2, 1, false, 'Worsened'],
    ['a shrinking unanswered-reviews queue (8 → 3, lower is better)', 3, 8, false, 'Improved'],
    ['a growing unanswered-reviews queue (3 → 8, lower is better)', 8, 3, false, 'Worsened'],
    ['a rising CPC (1.2 → 2.4, lower is better)', 2.4, 1.2, false, 'Worsened'],
    ['a falling CPC (2.4 → 1.2, lower is better)', 1.2, 2.4, false, 'Improved'],
  ] as const)('announces %s as its outcome', (_case, current, previous, higherIsBetter, expected) => {
    const { container, getByTestId } = render(
      <TrendArrow current={current} previous={previous} higherIsBetter={higherIsBetter} />,
    );
    expect(container.textContent).toBe(expected);
    expect(getByTestId('glyph').dataset.higherIsBetter).toBe(String(higherIsBetter));
  });
  it('announces unchanged for a change inside the stable band, whichever way is better', () => {
    const { container } = render(<TrendDelta current={102} previous={100} higherIsBetter={false} />);
    expect(container.textContent).toBe('Unchanged');
  });
  it('renders nothing without a baseline', () => {
    const { container } = render(<TrendArrow current={1} previous={null} higherIsBetter={false} />);
    expect(container.firstChild).toBeNull();
  });
});
