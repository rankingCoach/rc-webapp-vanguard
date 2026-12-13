import { expect, fn, waitFor, within } from 'storybook/test';
import { Table, type TableRowProps } from './Table';

export default { title: 'Vanguard/Table/Shadcn Selection' };

const selection = {
  getRowId: (row: TableRowProps) => row.id,
  canSelectRow: (row: TableRowProps) => row.available !== false,
  defaultSelectedIds: ['a'],
};

const data = {
  columns: [{ alias: 'item', text: 'Invoice', sortable: true, sticky: true }],
  collections: [
    { id: 'a', item: 'Alpha' },
    { id: 'b', item: 'Beta' },
    { id: 'c', item: 'Gamma' },
    { id: 'hidden', item: 'Zeta', isBlurred: true },
    { id: 'disabled', item: 'Unavailable', available: false },
  ],
};

export const SelectAcrossPages = {
  render: () => (
    <Table rowSelection={selection} clientPagination={{ pageSize: 2 }}
      toolbar={{ search: true }} data={data} testId="selection-table" />
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const { userEvent } = await import('vitest/browser');
    const { body } = document;
    const previousLook = body.getAttribute('data-design-language');
    const canvas = within(canvasElement);
    try {
      for (const look of [null, '']) {
        if (look === null) body.removeAttribute('data-design-language');
        else body.setAttribute('data-design-language', look);
        await waitFor(() => expect(canvas.queryByRole('checkbox')).not.toBeInTheDocument());
      }
      body.setAttribute('data-design-language', 'default');
      const header = await canvas.findByRole('checkbox', { name: 'Select all rows on this page' });
      await waitFor(() => expect(canvas.getAllByRole('checkbox')).toHaveLength(3));
      await expect(header).toBePartiallyChecked();
      await expect(canvas.getByText('1 of 3 rows selected')).toBeInTheDocument();
      header.focus();
      await userEvent.keyboard(' ');
      await expect(header).toBeChecked();
      await expect(canvas.getByText('2 of 3 rows selected')).toBeInTheDocument();
      await userEvent.click(canvas.getByRole('button', { name: 'Next' }));
      const row = await canvas.findByRole('checkbox', { name: 'Select row Gamma' });
      await expect(canvas.queryByRole('checkbox', { name: 'Select row Zeta' })).not.toBeInTheDocument();
      await userEvent.click(row.closest('[data-slot=checkbox]')!);
      await expect(canvas.getByText('3 of 3 rows selected')).toBeInTheDocument();
      await userEvent.click(canvas.getByRole('button', { name: 'Back' }));
      await expect(await canvas.findByRole('checkbox', { name: 'Select row Alpha' })).toBeChecked();
      const search = canvas.getByPlaceholderText('Search');
      await userEvent.fill(search, 'Gamma');
      await expect(canvas.getByText('1 of 1 row selected')).toBeInTheDocument();
      await userEvent.clear(search);
      await expect(canvas.getByText('3 of 3 rows selected')).toBeInTheDocument();
    } finally {
      if (previousLook === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previousLook);
    }
  },
};

const onSelectionRequest = fn();

export const ControlledSelection = {
  render: () => (
    <Table
      rowSelection={{
        ...selection,
        selectedIds: ['a'],
        onSelectedIdsChange: onSelectionRequest,
      }}
      data={data}
      hideFooter
    />
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const { userEvent } = await import('vitest/browser');
    const { body } = document;
    const previousLook = body.getAttribute('data-design-language');
    const canvas = within(canvasElement);
    onSelectionRequest.mockClear();
    try {
      body.setAttribute('data-design-language', 'default');
      const beta = await canvas.findByRole('checkbox', { name: 'Select row Beta' });
      await userEvent.click(beta.closest('[data-slot=checkbox]')!);
      expect(onSelectionRequest).toHaveBeenCalledOnce();
      expect(onSelectionRequest).toHaveBeenCalledWith(
        ['a', 'b'],
        expect.objectContaining({ reason: 'press', source: 'mouse', scope: 'row', rowId: 'b' }),
      );
      expect(beta).not.toBeChecked();
      expect(canvas.getByText('1 of 3 rows selected')).toBeInTheDocument();
    } finally {
      if (previousLook === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previousLook);
    }
  },
};

export const TranslucentStickySelection = {
  render: () => (
    <div style={{ width: 360 }}>
      <Table
        rowSelection={selection}
        data={{
          columns: [
            { alias: 'item', text: 'Invoice', sticky: true, styles: { minWidth: 96 } },
            { alias: 'detail', text: 'Detail', styles: { minWidth: 600 } },
          ],
          collections: [{ id: 'a', item: 'Alpha', detail: 'Content passing beneath the pinned columns' }],
        }}
      />
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const { body } = document;
    const previousLook = body.getAttribute('data-design-language');
    const canvas = within(canvasElement);
    const surface = 'rgb(246, 239, 230)';
    const translucentFill = 'rgba(0, 0, 0, 0.1)';
    try {
      body.setAttribute('data-design-language', 'default');
      const table = canvas.getByRole('table');
      const selectedRow = await canvas.findByRole('row', { selected: true });
      const [checkbox, firstCell, secondCell] = within(selectedRow).getAllByRole('cell');
      const container = table.closest<HTMLElement>('[data-slot=table-container]')!;
      container.scrollLeft = 160;
      await waitFor(() => expect(container.scrollLeft).toBe(160));
      expect(secondCell.getBoundingClientRect().left).toBeLessThan(firstCell.getBoundingClientRect().right);

      table.style.setProperty('--fn-bg', surface);
      table.style.setProperty('--vgk-table-selected-row-fill', translucentFill);
      expect(getComputedStyle(secondCell).backgroundColor).toBe(translucentFill);
      expect(getComputedStyle(secondCell).backgroundImage).toBe('none');
      for (const cell of [checkbox, firstCell]) {
        expect(getComputedStyle(cell).backgroundColor).toBe(surface);
        expect(getComputedStyle(cell).backgroundImage).toBe(`linear-gradient(${translucentFill}, ${translucentFill})`);
      }

      // The opaque stock fill covers the base exactly as it covers an ordinary cell.
      table.style.removeProperty('--vgk-table-selected-row-fill');
      const stockFill = getComputedStyle(secondCell).backgroundColor;
      expect(stockFill).toMatch(/^oklch\([^/]+\)$/);
      for (const cell of [checkbox, firstCell]) {
        expect(getComputedStyle(cell).backgroundColor).toBe(surface);
        expect(getComputedStyle(cell).backgroundImage).toBe(`linear-gradient(${stockFill}, ${stockFill})`);
      }
    } finally {
      if (previousLook === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previousLook);
    }
  },
};
