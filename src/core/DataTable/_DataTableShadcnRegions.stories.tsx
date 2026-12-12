import { useState } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { DataTable, DataTableBody, DataTableCell, DataTableHead, DataTableRow } from './DataTable';

export default { title: 'Vanguard/DataTable/Shadcn Regions' };

function InvoiceTable() {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const rows = ['Alpha', 'Beta'].filter((row) => row.toLowerCase().includes(query.toLowerCase()));
  const visible = rows[page];
  return (
    <DataTable
      toolbar={(
        <label>Filter invoices <input value={query} onChange={(event) => {
          setQuery(event.target.value);
          setPage(0);
        }} /></label>
      )}
      pagination={(
        <button onClick={() => setPage(1)} type="button" disabled={rows.length < 2 || page === 1}>Next invoice</button>
      )}
      appearance="framed"
      maxHeight="100px"
      minWidth="460px"
    >
      <DataTableHead><DataTableRow><DataTableCell>Invoice</DataTableCell></DataTableRow></DataTableHead>
      <DataTableBody>
        {visible && <DataTableRow><DataTableCell>{visible}</DataTableCell></DataTableRow>}
      </DataTableBody>
    </DataTable>
  );
}

export const ComposedControls = {
  render: () => <div style={{ maxWidth: 320 }}><InvoiceTable /></div>,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const { userEvent } = await import('vitest/browser');
    const { body } = document;
    const previousLook = body.getAttribute('data-design-language');
    const canvas = within(canvasElement);
    const container = canvas.getByTestId('data-table-container');
    try {
      for (const look of [null, '']) {
        if (look === null) body.removeAttribute('data-design-language');
        else body.setAttribute('data-design-language', look);
        await waitFor(() => expect(canvas.queryByRole('textbox', { name: 'Filter invoices' })).not.toBeInTheDocument());
        expect(canvas.queryByRole('button', { name: 'Next invoice' })).not.toBeInTheDocument();
      }
      body.setAttribute('data-design-language', 'shadcn');
      const filter = await canvas.findByRole('textbox', { name: 'Filter invoices' });
      const next = canvas.getByRole('button', { name: 'Next invoice' });
      expect(container).not.toContainElement(filter);
      expect(container).not.toContainElement(next);
      expect(container.previousElementSibling).toContainElement(filter);
      expect(container.nextElementSibling).toContainElement(next);
      expect(container.scrollWidth).toBeGreaterThan(container.clientWidth);
      await userEvent.click(next);
      expect(canvas.getByRole('cell', { name: 'Beta' })).toBeVisible();
      await userEvent.fill(filter, 'Alpha');
      expect(canvas.getByRole('cell', { name: 'Alpha' })).toBeVisible();
      expect(next).toBeDisabled();
    } finally {
      if (previousLook === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previousLook);
    }
  },
};
