import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import {
  BusinessDirectoriesCardsPlaceholder,
  BusinessDirectoriesListPlaceholder,
} from './BusinessDirectoriesListPlaceholder';

test.each([
  { Placeholder: BusinessDirectoriesListPlaceholder, withFilters: 27, withoutFilters: 20 },
  { Placeholder: BusinessDirectoriesCardsPlaceholder, withFilters: 25, withoutFilters: 22 },
])('$Placeholder.name hides only the filter placeholders', ({ Placeholder, withFilters, withoutFilters }) => {
  const { rerender } = render(<Placeholder />);
  const region = within(screen.getByTestId('DirectoriesCardList_loading'));

  expect(region.getAllByTestId('Skeleton')).toHaveLength(withFilters);
  rerender(<Placeholder hideFilters />);
  expect(region.getAllByTestId('Skeleton')).toHaveLength(withoutFilters);
});
