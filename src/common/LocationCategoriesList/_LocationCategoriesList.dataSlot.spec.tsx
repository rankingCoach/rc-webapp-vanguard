import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { LocationCategoriesList } from './LocationCategoriesList';

describe('LocationCategoriesList', () => {
  it('shows the primary category and the other categories after the first element', () => {
    const { container } = render(
      <LocationCategoriesList
        categories={{
          primary: { id: 1, name: 'Comic shop' },
          elements: [
            { id: 1, category: { name: 'Comic shop' } },
            { id: 2, category: { name: 'Book store' } },
          ],
        }}
      />,
    );
    expect(container.querySelector('[data-slot="location-categories-list"]')).not.toBeNull();
    expect(screen.queryByText('Primary category')).not.toBeNull();
    expect(screen.queryAllByText('Comic shop')).toHaveLength(1);
    expect(screen.queryByText('Book store')).not.toBeNull();
  });
});
