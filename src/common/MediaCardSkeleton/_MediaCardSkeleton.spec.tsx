import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import { MediaCardSkeleton } from './MediaCardSkeleton';
import styles from './MediaCardSkeleton.module.scss';

test('renders the media and caption placeholders on either card surface', () => {
  const { container, rerender } = render(<MediaCardSkeleton />);
  const card = () => container.firstElementChild!;
  expect(card()).toHaveClass(styles.card);
  expect(card()).not.toHaveClass(styles.cardFlat);
  expect(card().querySelectorAll('[data-slot="skeleton"]')).toHaveLength(2);
  expect(card().querySelector(`.${styles.content} [data-slot="skeleton"]`)).toHaveStyle({ height: '14px' });

  rerender(<MediaCardSkeleton surface="flat" />);
  expect(card()).toHaveClass(styles.card, styles.cardFlat);
  expect(card().querySelectorAll('[data-slot="skeleton"]')).toHaveLength(2);
});
