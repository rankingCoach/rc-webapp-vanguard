import { fireEvent, render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ColumnDef } from '../types';
import { EntityListTableHeader } from './EntityListTableHeader';

/**
 * `HeaderCell` is additive: it renders a column whose header is itself a control. Every column that
 * does not set one — the entire rest of the app — must keep the header it had, which is what the
 * first two tests pin.
 */
type Row = { id: number };

const renderHeader = (columns: ColumnDef<Row>[], onToggleSort = vi.fn()) => {
  render(<EntityListTableHeader columns={columns} sort={{ key: '', direction: 'asc' }} onToggleSort={onToggleSort} />);

  return { onToggleSort };
};

describe('EntityListTableHeader', () => {
  it("renders a plain column's label, as before", () => {
    renderHeader([{ key: 'name', header: 'Name' }]);

    expect(screen.getByText('Name')).toBeTruthy();
  });

  it("keeps a sortable column's header a sort control, as before", () => {
    const { onToggleSort } = renderHeader([{ key: 'name', header: 'Name', sortable: true }]);

    fireEvent.click(screen.getByRole('button'));

    expect(onToggleSort).toHaveBeenCalledWith('name');
  });

  it("renders the column's own control instead of the label when it supplies one", () => {
    renderHeader([
      // biome-ignore lint/correctness/noComponentHookFactories: inline column fixture, as in rc-webapp
      { key: 'select', header: 'Select', HeaderCell: () => <input type="checkbox" aria-label="Select page" /> },
      { key: 'name', header: 'Name' },
    ]);

    expect(screen.getByLabelText('Select page')).toBeTruthy();
    // The label it replaces is gone, while the neighbouring column is untouched.
    expect(screen.queryByText('Select')).toBeNull();
    expect(screen.getByText('Name')).toBeTruthy();
  });
});
