import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { AiVisibilityCategories } from './AiVisibilityCategories';

test('renders supplied categories and reports the ID of the activated recommendation', () => {
  const onRecommendationsClick = vi.fn();
  render(
    <AiVisibilityCategories
      categories={[
        { id: 'listings', title: 'Listings', description: 'Findable listings', summary: 'Summary', score: 75 },
        { id: 'reviews', title: 'Reviews', description: 'Customer feedback', summary: 'Summary', score: 50, recommendationsCount: 1 },
      ]}
      onRecommendationsClick={onRecommendationsClick}
    />,
  );
  expect(screen.getByText('Listings')).toBeInTheDocument();
  expect(screen.getByText('Reviews')).toBeInTheDocument();
  fireEvent.click(screen.getByTestId('ai-visibility-category-recommendations'));
  expect(onRecommendationsClick).toHaveBeenCalledExactlyOnceWith('reviews');
});
