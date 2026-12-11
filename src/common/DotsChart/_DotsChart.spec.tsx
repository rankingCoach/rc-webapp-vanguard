import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import { DotsChart } from './DotsChart';
import styles from './DotsChart.module.scss';

test.each([
  [0, 0],
  [42.5, 43],
  [100, 100],
])('fills the first %s percent of the 100 dots', (percentage, filled) => {
  const { container } = render(<DotsChart percentage={percentage} />);
  const dots = Array.from(container.firstElementChild?.children ?? []);

  expect(dots).toHaveLength(100);
  expect(dots.slice(0, filled).every((dot) => dot.classList.contains(styles.dotsChartDotFilled))).toBe(true);
  expect(dots.slice(filled).every((dot) => dot.classList.contains(styles.dotsChartDotEmpty))).toBe(true);
});
