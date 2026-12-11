import type { ListPageQuickFilterProps } from '@common/ListPage/ListPage';
import { ListPageCheckboxFilter } from '@common/ListPage/ListPageFilters/ListPageCheckboxFilter';
import { act, render, screen } from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ListPageActions } from './ListPageActions';

const media = vi.hoisted(() => ({ isPhone: false }));
vi.mock('@custom-hooks/use-media-query/use-media-query', () => ({ useMediaQuery: () => media.isPhone }));

// A quick filter as rc-webapp writes one: it holds state of its own.
const HookedQuickFilter = (props: ListPageQuickFilterProps) => {
  const [label] = useState('Quick filter');
  return (
    <button type="button" onClick={props.applyFilters}>
      {label}
    </button>
  );
};

const filters = {
  automaticRequest: false,
  elements: [
    new ListPageCheckboxFilter<string>({
      name: 'Status',
      queryParam: 'status',
      options: [{ name: 'published', labelText: 'Published' }],
    }),
  ],
};

const renderActions = () => (
  <ListPageActions
    {...({} as any)}
    filters={filters}
    refreshFunction={vi.fn()}
    listState={{ filters: {} }}
    listActions={{ setFilter: vi.fn(), setFilters: vi.fn(), setFiltersModified: vi.fn() }}
    applyFilters={vi.fn()}
    slots={{ quickFilter: HookedQuickFilter }}
  />
);

// R1-12 F2: the quick filter shows only on a phone under the design language; showing or hiding it must not change
// ListPageActions' own hook list.
describe('ListPageActions quick filter slot with hooks', () => {
  afterEach(() => {
    document.body.removeAttribute('data-design-language');
    media.isPhone = false;
  });

  it('appears and disappears with the viewport without breaking the hook order', () => {
    document.body.setAttribute('data-design-language', '');
    const { rerender } = render(renderActions());
    expect(screen.queryByText('Quick filter')).toBeNull();

    media.isPhone = true;
    act(() => rerender(renderActions()));
    expect(screen.getByText('Quick filter')).toBeInTheDocument();

    media.isPhone = false;
    act(() => rerender(renderActions()));
    expect(screen.queryByText('Quick filter')).toBeNull();
  });
});
