import { render, screen } from '@test-utils/test-utils';
import { createContext } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Table, type TableContextType } from './Table';
import { TableBody } from './TableBody/TableBody';
import { TableFooter } from './TableFooter/TableFooter';
import { VanguardThemeProvider } from '../VanguardThemeProvider/VanguardThemeProvider';
import { TableHeader } from './TableHeader/TableHeader';

const attribute = 'data-design-language';
let previousLook: string | null;

beforeEach(() => {
  previousLook = document.body.getAttribute(attribute);
});

afterEach(() => {
  if (previousLook === null) document.body.removeAttribute(attribute);
  else document.body.setAttribute(attribute, previousLook);
});

it.each([null, '', 'default'])('renders standalone parts with a custom provider in look %s', (look) => {
  if (look === null) document.body.removeAttribute(attribute);
  else document.body.setAttribute(attribute, look);
  const provider = createContext<TableContextType & { selection?: string[] }>({
    selection: ['legacy-key'],
    data: {
      columns: [{ alias: 'item', text: 'Invoice' }],
      collections: [{ item: 'Remote invoice' }],
    },
  });

  const { container } = render(
    <table>
      <TableHeader provider={provider} />
      <TableBody provider={provider} />
      <TableFooter provider={provider} />
    </table>,
  );
  expect(screen.getByRole('columnheader', { name: 'Invoice' })).toBeVisible();
  expect(screen.getByRole('cell', { name: 'Remote invoice' })).toBeVisible();
  expect(container.querySelector('tfoot td')).toHaveAttribute('colspan', '1');
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
});

it('applies modern paint to raw-table parts without adding a sort or selection control', () => {
  document.body.removeAttribute(attribute);
  const provider = createContext<TableContextType>({
    data: {
      columns: [{ alias: 'item', text: 'Invoice', sortable: true }],
      collections: [{ item: 'Remote invoice' }],
    },
  });
  const { container } = render(
    <VanguardThemeProvider config={{ behaviour: { 'table.rendering': 'modern' } }}>
      <table>
        <TableHeader provider={provider} />
        <TableBody provider={provider} />
      </table>
    </VanguardThemeProvider>,
  );
  expect(container.querySelector('thead')).toHaveAttribute('data-vg-table-rendering', 'modern');
  expect(screen.getByRole('cell', { name: 'Remote invoice' })).toHaveAttribute('data-vg-table-rendering', 'modern');
  expect(screen.getByRole('table')).not.toHaveAttribute('data-vg-table-rendering');
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  expect(container.querySelector('caption, tfoot, [data-slot=table-container]')).toBeNull();
});

it('does not validate provisional IDs during loading and keeps the initial selection for loaded rows', async () => {
  document.body.setAttribute(attribute, 'default');
  const getRowId = vi.fn((row) => row.id);
  const rowSelection = { getRowId, defaultSelectedIds: ['a'] };
  const columns = [{ alias: 'item', text: 'Invoice' }];
  const { container, rerender } = render(
    <Table isLoading rowSelection={rowSelection} data={{ columns, collections: [{ item: 'Provisional invoice' }] }} />,
  );
  expect(container.querySelector('[data-slot=table-placeholder]')).toBeInTheDocument();
  expect(getRowId).not.toHaveBeenCalled();
  rerender(<Table rowSelection={rowSelection} data={{ columns, collections: [{ id: 'a', item: 'Invoice A' }] }} />);
  expect(await screen.findByRole('checkbox', { name: 'Select row Invoice A' })).toBeChecked();
});

it('uses the localized visible Back and Next labels as their default-look accessible names', () => {
  document.body.setAttribute(attribute, 'default');
  vi.stubGlobal('TranslationsData', {
    Back: 'Zurück',
    'Previous page': 'Vorherige Seite',
    Next: 'Weiter',
    'Next page': 'Nächste Seite',
  });
  try {
    render(<Table clientPagination={{ pageSize: 1 }} data={{
      columns: [{ alias: 'item', text: 'Invoice' }],
      collections: [{ item: 'Invoice A' }, { item: 'Invoice B' }],
    }} />);
    for (const text of ['Zurück', 'Weiter']) {
      const label = screen.getByText(text);
      expect(label.closest('button')).toHaveAccessibleName(text);
    }
  } finally {
    vi.unstubAllGlobals();
  }
});
