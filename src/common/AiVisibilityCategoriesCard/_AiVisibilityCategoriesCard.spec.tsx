import '@testing-library/jest-dom/vitest';
import { fireEvent, render, renderWithDesignLanguage, screen } from '@test-utils/test-utils';
import { act } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { AiVisibilityCategoriesCard } from './AiVisibilityCategoriesCard';

const copy = { title: 'Example category', description: 'Category description', summary: 'Category summary' };

afterEach(() => vi.useRealTimers());

it.each([
  [40, 'Bad'],
  [60, 'Unstable'],
  [70, 'Stable'],
  [88, 'Good'],
  [89, 'Excellent'],
])('shows the status for score %s', (score, status) => {
  render(<AiVisibilityCategoriesCard {...copy} score={score} />);
  expect(screen.getByText(status)).toBeVisible();
  expect(screen.queryByTestId('ai-visibility-category-recommendations')).not.toBeInTheDocument();
});

it.each([false, true])('animates the score and exposes recommendations with design language %s', (designLanguage) => {
  vi.useFakeTimers();
  const onRecommendationsClick = vi.fn();
  renderWithDesignLanguage(
    designLanguage,
    <AiVisibilityCategoriesCard
      {...copy}
      score={72.5}
      recommendationsCount={1}
      onRecommendationsClick={onRecommendationsClick}
    />,
  );
  expect(screen.getByText(copy.title)).toBeVisible();
  expect(screen.getByText(copy.description)).toBeVisible();
  expect(screen.getByText(copy.summary)).toBeVisible();
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  act(() => vi.advanceTimersByTime(40));
  expect(screen.getByText('6')).toBeVisible();
  act(() => vi.advanceTimersByTime(440));
  expect(screen.getByText('72.5')).toBeVisible();
  expect(screen.getByText('/100')).toBeVisible();
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '73');
  const recommendations = screen.getByRole('button', { name: '1 Recommendation' });
  fireEvent.click(recommendations);
  expect(onRecommendationsClick).toHaveBeenCalledTimes(1);
});
