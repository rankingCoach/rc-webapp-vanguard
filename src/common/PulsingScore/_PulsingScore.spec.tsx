import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { PulsingScore } from './PulsingScore';
import styles from './PulsingScore.module.scss';

test.each([
  { color: 'green', small: false, score: 85, modifier: undefined, textType: 'heading-3' },
  { color: 'yellow', small: false, score: 50, modifier: 'med', textType: 'heading-3' },
  { color: 'red', small: true, score: 25, modifier: 'low', textType: 'heading-4' },
] as const)('shows a $color $score% score in the correct size', ({ color, small, score, modifier, textType }) => {
  render(<PulsingScore score={score} color={color} small={small} />);

  const label = screen.getByText(`${score}%`);
  expect(label).toHaveAttribute('data-type', textType);
  expect(label.parentElement).toHaveClass(styles.container);
  if (modifier) expect(label.parentElement).toHaveClass(styles[modifier]);
  if (small) expect(label.parentElement).toHaveClass(styles.small);
});
