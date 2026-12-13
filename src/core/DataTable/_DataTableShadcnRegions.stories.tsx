import { useState } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { TablePageSummary, TableToolbar } from '@vanguard/Table';
import { TableSelectionCheckbox } from '../Table/TableSelectionCheckbox';
import { useRowSelection } from '../_internal/row-selection/use-row-selection';
import { DataTableRowsPerPage, DataTableSelectionCount } from './index';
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
      body.setAttribute('data-design-language', 'default');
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

const invoices = [{ id: 'alpha', item: 'Alpha', amount: '20' }, { id: 'beta', item: 'Beta', amount: '30' }];
const columns = [{ alias: 'item', text: 'Invoice' }, { alias: 'amount', text: 'Amount' }] as const;
const invoiceId = (row: typeof invoices[number]) => row.id;

function InvoiceSelection() {
  const [query, setQuery] = useState('');
  const [hidden, setHidden] = useState<string[]>([]);
  const [pageSize, setPageSize] = useState(1);
  const filtered = invoices.filter((row) => row.item.toLowerCase().includes(query.toLowerCase()));
  const pageRows = filtered.slice(0, pageSize);
  const selection = useRowSelection({ rows: invoices, pageRows, getRowId: invoiceId });
  const shownColumns = columns.filter(({ alias }) => !hidden.includes(alias));

  return (
    <DataTable
      appearance="framed"
      toolbar={(
        <TableToolbar
          testId="invoice-toolbar"
          options={{ search: true, columnPicker: true }}
          searchText={query}
          onSearchTextChange={setQuery}
          columns={[...columns]}
          hiddenColumns={hidden}
          onToggleColumn={(alias) => setHidden((current) => current.includes(alias)
            ? current.filter((key) => key !== alias)
            : [...current, alias])}
        />
      )}
      pagination={(
        <>
          <DataTableSelectionCount selectedCount={filtered.filter((row) => selection.isSelected(row.id)).length}
            rowCount={filtered.length} />
          <DataTableRowsPerPage pageSize={pageSize} pageSizeOptions={[1, 2]} onPageSizeChange={setPageSize} />
          <TablePageSummary currentPage={1} pageCount={Math.ceil(filtered.length / pageSize)} />
        </>
      )}
    >
      <DataTableHead>
        <DataTableRow>
          <DataTableCell header>
            <TableSelectionCheckbox
              label="Select page invoices"
              {...selection.headerState}
              onCheckedChange={(next, details) => selection.toggleAllOnPage(next, details)}
            />
          </DataTableCell>
          {shownColumns.map(({ alias, text }) => <DataTableCell key={alias}>{text}</DataTableCell>)}
        </DataTableRow>
      </DataTableHead>
      <DataTableBody>
        {pageRows.map((row) => (
          <DataTableRow key={row.id} selected={selection.isSelected(row.id)}>
            <DataTableCell>
              <TableSelectionCheckbox
                label={`Select ${row.item}`}
                checked={selection.isSelected(row.id)}
                onCheckedChange={(next, details) => selection.toggleRow(row.id, next, details)}
              />
            </DataTableCell>
            {shownColumns.map(({ alias }) => <DataTableCell key={alias}>{row[alias]}</DataTableCell>)}
          </DataTableRow>
        ))}
      </DataTableBody>
    </DataTable>
  );
}

export const ComposedSelectionAndPaging = {
  beforeEach: () => {
    const { body } = document;
    const previousLook = body.getAttribute('data-design-language');
    body.setAttribute('data-design-language', 'default');
    return () => {
      if (previousLook === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previousLook);
    };
  },
  render: () => <InvoiceSelection />,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const { userEvent } = await import('vitest/browser');
    const canvas = within(canvasElement);
    const alpha = await canvas.findByRole('checkbox', { name: 'Select Alpha' });
    await userEvent.click(alpha.closest('[data-slot=checkbox]')!);
    expect(alpha.closest('tr')).toHaveAttribute('data-selected');
    expect(canvas.getByText('1 of 2 rows selected')).toBeVisible();
    expect(canvas.getByText('Page 1 of 2')).toBeVisible();

    await userEvent.click(canvas.getByRole('combobox', { name: 'Rows per page' }));
    await userEvent.click(await within(document.body).findByRole('option', { name: '2' }));
    expect(canvas.getByText('Page 1 of 1')).toBeVisible();
    expect(canvas.getByRole('cell', { name: 'Beta' })).toBeVisible();
    expect(canvas.getByRole('checkbox', { name: 'Select page invoices' })).toBePartiallyChecked();

    await userEvent.click(canvas.getByRole('button', { name: 'Show or hide columns' }));
    await userEvent.click(await within(document.body).findByRole('menuitemcheckbox', { name: 'Amount' }));
    expect(canvas.queryByRole('columnheader', { name: 'Amount' })).not.toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await userEvent.fill(canvas.getByPlaceholderText('Search'), 'Beta');
    expect(canvas.getByText('0 of 1 row selected')).toBeVisible();
    expect(canvas.queryByRole('cell', { name: 'Alpha' })).not.toBeInTheDocument();
  },
};
