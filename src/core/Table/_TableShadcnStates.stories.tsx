import { expect, waitFor, within } from 'storybook/test';
import { DataTable, DataTableBody, DataTableCell, DataTableRow } from '@vanguard/DataTable/DataTable';
import { Table } from './Table';

export default { title: 'Vanguard/Table/Shadcn States' };

export const CaptionAndEmptyState = {
  render: () => (
    <div>
      <Table
        caption="Invoice totals"
        emptyState="No matching invoices"
        testId="empty-table"
        data={{ columns: [{ alias: 'item', text: 'Invoice' }, { alias: 'amount', text: 'Amount' }], collections: [] }}
        hideFooter
      />
      <Table testId="default-empty-table" data={{ columns: [{ alias: 'item', text: 'Invoice' }], collections: [] }} hideFooter />
      <DataTable caption="Manual entries" testId="captioned-data-table" aria-label="Manual table">
        <DataTableBody><DataTableRow><DataTableCell>Entry 1</DataTableCell></DataTableRow></DataTableBody>
      </DataTable>
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const { body } = document;
    const previousLook = body.getAttribute('data-design-language');
    const canvas = within(canvasElement);
    const table = within(canvas.getByTestId('empty-table')).getByRole('table');
    const dataTable = canvas.getByTestId('captioned-data-table');
    try {
      for (const look of [null, '']) {
        if (look === null) body.removeAttribute('data-design-language');
        else body.setAttribute('data-design-language', look);
        await waitFor(() => expect(table.querySelectorAll('tbody tr')).toHaveLength(0));
        expect(table.querySelector('caption')).toBeNull();
        expect(dataTable.querySelector('caption')).toBeNull();
      }
      body.setAttribute('data-design-language', 'default');
      await waitFor(() => expect(table.querySelector('caption')).toHaveTextContent('Invoice totals'));
      expect(dataTable.querySelector('caption')).toHaveTextContent('Manual entries');
      expect(getComputedStyle(table.querySelector('caption')!).captionSide).toBe('bottom');
      expect(getComputedStyle(dataTable.querySelector('caption')!).captionSide).toBe('bottom');
      const empty = within(table).getByRole('cell', { name: 'No matching invoices' });
      expect(empty).toHaveAttribute('colspan', '2');
      expect(empty.getBoundingClientRect().height).toBe(96);
      expect(getComputedStyle(empty).textAlign).toBe('center');
      expect(within(canvas.getByTestId('default-empty-table')).getByText('No results.')).toBeInTheDocument();
    } finally {
      if (previousLook === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previousLook);
    }
  },
};
