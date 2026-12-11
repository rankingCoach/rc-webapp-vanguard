import { render } from '@test-utils/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { SearchInput } from './SearchInput';
import { SearchInputLoader } from './SearchInputLoader/SearchInputLoader';

describe('SearchInput', () => {
  it('slots the search input and its loader', () => {
    const { container } = render(
      <>
        <SearchInput onSearchChange={vi.fn()} searchBusinessCallback={vi.fn()} onSuggestionClick={vi.fn()} />
        <SearchInputLoader />
      </>,
    );
    expect(container.querySelector('[data-slot="search-input"]')).not.toBeNull();
    expect(container.querySelector('[data-slot="search-input-loader"]')).not.toBeNull();
  });
});
