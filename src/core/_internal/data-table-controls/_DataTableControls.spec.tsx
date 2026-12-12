import { fireEvent, render, screen, within } from '@test-utils/test-utils';
import { expect, it, vi } from 'vitest';
import { DataTableRowsPerPage } from './DataTableControls';

it('retains the page size and selected option when a controlled host ignores the request', async () => {
  const onPageSizeChange = vi.fn();
  const view = render(<DataTableRowsPerPage pageSize={10} pageSizeOptions={[10, 25]} onPageSizeChange={onPageSizeChange} />);
  const combo = screen.getByRole('combobox', { name: 'Rows per page' });
  fireEvent.mouseDown(combo, { button: 0 });
  fireEvent.click(await screen.findByRole('option', { name: '25' }));

  expect(onPageSizeChange).toHaveBeenCalledExactlyOnceWith(25, expect.objectContaining({ reason: 'item-press', canceled: false }));
  expect(combo).toHaveTextContent('10');

  fireEvent.mouseDown(combo, { button: 0 });
  const listbox = await screen.findByRole('listbox');
  expect(within(listbox).getByRole('option', { name: '10' })).toHaveAttribute('aria-selected', 'true');
  fireEvent.keyDown(listbox, { key: 'Escape' });
  view.rerender(<DataTableRowsPerPage pageSize={25} pageSizeOptions={[10, 25]} onPageSizeChange={onPageSizeChange} />);
  expect(combo).toHaveTextContent('25');
});
