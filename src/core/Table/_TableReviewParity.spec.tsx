import { render, screen } from '@test-utils/test-utils';
import { createContext } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Table, type TableContextType } from './Table';
import { TableBody } from './TableBody/TableBody';
import { TableFooter } from './TableFooter/TableFooter';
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

it.each([null, '', 'shadcn'])('renders standalone parts with a custom provider in look %s', (look) => {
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

it('does not validate provisional IDs during loading and keeps the initial selection for loaded rows', async () => {
  document.body.setAttribute(attribute, 'shadcn');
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
  document.body.setAttribute(attribute, 'shadcn');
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
