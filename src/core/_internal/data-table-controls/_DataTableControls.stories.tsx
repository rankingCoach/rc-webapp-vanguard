import type { StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { DataTable, DataTableBody, DataTableCell, DataTableRow } from '@vanguard/DataTable/DataTable';
import { type ComponentProps, useState } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';
import { DataTableRowsPerPage, DataTableSelectionCount } from './DataTableControls';

export default {
  title: 'Vanguard/DataTable/Footer Controls',
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      if (previousLook === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previousLook);
      restoreTheme();
    };
  },
};

const SelectionCountExample = () => {
  const [counts, setCounts] = useState({ selectedCount: 0, rowCount: 0 });
  return (
    <div>
      <DataTable aria-label="Invoices" pagination={<DataTableSelectionCount {...counts} />}>
        <DataTableBody>
          <DataTableRow>
            <DataTableCell>Invoice 1</DataTableCell>
          </DataTableRow>
        </DataTableBody>
      </DataTable>
      <button onClick={() => setCounts({ selectedCount: 2, rowCount: 3 })}>Select two rows</button>
      <button onClick={() => setCounts({ selectedCount: 1, rowCount: 1 })}>Filter to one row</button>
    </div>
  );
};

export const SelectionCount: StoryObj = {
  render: () => <SelectionCountExample />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const status = canvas.getByRole('status');
    await expect(status).toHaveTextContent('0 of 0 rows selected');
    await userEvent.click(canvas.getByRole('button', { name: 'Select two rows' }));
    await expect(status).toHaveTextContent('2 of 3 rows selected');
    await userEvent.click(canvas.getByRole('button', { name: 'Filter to one row' }));
    await expect(status).toHaveTextContent('1 of 1 row selected');

    const roleProbe = document.createElement('span');
    roleProbe.style.color = 'var(--vgk-role-fg-muted)';
    canvasElement.append(roleProbe);
    try {
      const { defaultLookLight, defaultLookDark } = readPresetStyles(() => ({
        ink: getComputedStyle(status).color,
        mutedRole: getComputedStyle(roleProbe).color,
      }));
      expect(defaultLookLight.ink).toBe(defaultLookLight.mutedRole);
      expect(defaultLookDark.ink).toBe(defaultLookDark.mutedRole);
      expect(defaultLookLight.ink).not.toBe(defaultLookDark.ink);
      status.style.setProperty('--fn-fg-light', '#123456');
      expect(getComputedStyle(status).color).toBe('rgb(18, 52, 86)');
    } finally {
      status.style.removeProperty('--fn-fg-light');
      roleProbe.remove();
    }
  },
};

type RowsPerPageArgs = Pick<ComponentProps<typeof DataTableRowsPerPage>, 'onPageSizeChange'>;

const RowsPerPageExample = ({ onPageSizeChange }: RowsPerPageArgs) => {
  const [pageSize, setPageSize] = useState(20);
  const [disabled, setDisabled] = useState(false);
  return (
    <div>
      <DataTable
        aria-label="Invoices"
        pagination={
          <DataTableRowsPerPage
            pageSize={pageSize}
            pageSizeOptions={[10, 25, 50]}
            disabled={disabled}
            onPageSizeChange={(next, details) => {
              if (next === 50 && 'cancel' in details) details.cancel();
              else setPageSize(next);
              onPageSizeChange(next, details);
            }}
          />
        }
      >
        <DataTableBody>
          <DataTableRow>
            <DataTableCell>Invoice 1</DataTableCell>
          </DataTableRow>
        </DataTableBody>
      </DataTable>
      <button onClick={() => setPageSize(10)}>Reset page size</button>
      <button onClick={() => setDisabled(true)}>Disable page size</button>
    </div>
  );
};

export const RowsPerPage: StoryObj<RowsPerPageArgs> = {
  args: { onPageSizeChange: fn() },
  render: (args) => <RowsPerPageExample {...args} />,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const combo = canvas.getByRole('combobox', { name: 'Rows per page' });
    await expect(canvas.getByText('Rows per page')).toBeVisible();
    await expect(combo).toHaveTextContent('20');
    const selectOption = async (label: string) => {
      await userEvent.click(combo);
      const listbox = await within(document.body).findByRole('listbox');
      await userEvent.click(within(listbox).getByRole('option', { name: label }));
      return listbox;
    };

    await selectOption('25');
    await expect(args.onPageSizeChange).toHaveBeenNthCalledWith(
      1,
      25,
      expect.objectContaining({
        reason: 'item-press',
        source: 'mouse',
        event: expect.objectContaining({ type: 'click', isTrusted: true }),
      }),
    );
    await expect(combo).toHaveTextContent('25');
    await waitFor(() => expect(within(document.body).queryByRole('listbox')).toBeNull());
    const listbox = await selectOption('50');
    await expect(args.onPageSizeChange).toHaveBeenNthCalledWith(2, 50, expect.objectContaining({ canceled: true }));
    await expect(combo).toHaveTextContent('25');
    await expect(within(listbox).getByRole('option', { name: '25' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Escape}');
    await userEvent.click(canvas.getByRole('button', { name: 'Reset page size' }));
    await expect(combo).toHaveTextContent('10');
    await userEvent.click(canvas.getByRole('button', { name: 'Disable page size' }));
    await expect(combo).toHaveAttribute('aria-disabled', 'true');
    await expect(args.onPageSizeChange).toHaveBeenCalledTimes(2);
  },
};
