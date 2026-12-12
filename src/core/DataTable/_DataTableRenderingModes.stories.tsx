import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { expect, within } from 'storybook/test';
import { DataTableRowsPerPage, DataTableSelectionCount } from '../_internal/data-table-controls/DataTableControls';
import { VanguardThemeProvider } from '../VanguardThemeProvider/VanguardThemeProvider';
import { DataTable, DataTableBody, DataTableCell, DataTableHead, DataTableRow } from './DataTable';

export default { title: 'Vanguard/DataTable/Rendering Modes' };

const fixture = (preset: 'designLanguage' | 'default', mode: 'legacy' | 'modern') => (
  <VanguardThemeProvider config={{ preset, ownSwitch: true, behaviour: { 'table.rendering': mode } }}>
    <div style={mode === 'modern' ? {
      '--fn-bg-surface': '#fff', '--fn-bg-hov-n-gl': '#126400',
    } as CSSProperties : undefined}>
      <DataTable
        appearance="framed"
        stickyFirstColumn
        caption="Invoices"
        toolbar={<button type="button">Filter</button>}
        pagination={
          <>
            <DataTableSelectionCount selectedCount={1} rowCount={2} />
            <DataTableRowsPerPage pageSize={10} pageSizeOptions={[10, 25]} onPageSizeChange={() => {}} />
          </>
        }
      >
        <DataTableHead><DataTableRow><DataTableCell>Name</DataTableCell></DataTableRow></DataTableHead>
        <DataTableBody>
          <DataTableRow selected><DataTableCell>Alpha</DataTableCell></DataTableRow>
          <DataTableRow hover><DataTableCell>Beta</DataTableCell></DataTableRow>
        </DataTableBody>
      </DataTable>
    </div>
  </VanguardThemeProvider>
);

export const ModernOnDesignLanguage = {
  render: () => fixture('designLanguage', 'modern'),
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const table = canvas.getByRole('table');
    expect(document.body).toHaveAttribute('data-design-language', '');
    expect(table).toHaveAttribute('data-vg-table-rendering', 'modern');
    expect(canvas.getByText('Invoices').tagName).toBe('CAPTION');
    expect(canvas.getByRole('button', { name: 'Filter' })).toBeVisible();
    expect(canvas.getByText('1 of 2 rows selected')).toBeVisible();
    expect(canvas.getByRole('combobox', { name: 'Rows per page' })).toHaveTextContent('10');
    expect(getComputedStyle(canvas.getByRole('columnheader')).height).toBe('40px');
    expect(getComputedStyle(canvas.getByTestId('data-table-container')).borderTopLeftRadius).toBe('8px');
    const sticky = canvas.getByRole('cell', { name: 'Alpha' });
    expect(getComputedStyle(sticky).backgroundColor).toBe('rgb(255, 255, 255)');
    const probe = document.createElement('span');
    const tint = 'color-mix(in srgb, #126400 50%, #fff)';
    probe.style.backgroundImage = `linear-gradient(${tint}, ${tint})`;
    canvasElement.append(probe);
    try {
      expect(getComputedStyle(sticky).backgroundImage).toBe(getComputedStyle(probe).backgroundImage);
    } finally {
      probe.remove();
    }
  },
};

export const LegacyOnDefault = {
  beforeEach: withoutStorybookTheme,
  render: () => fixture('default', 'legacy'),
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    expect(document.body).toHaveAttribute('data-design-language', 'shadcn');
    expect(canvasElement.querySelector('[data-vg-table-rendering]')).toBeNull();
    expect(canvas.queryByText('Invoices')).not.toBeInTheDocument();
    expect(canvas.queryByRole('button', { name: 'Filter' })).not.toBeInTheDocument();
    expect(canvas.queryByRole('combobox', { name: 'Rows per page' })).not.toBeInTheDocument();
    expect(getComputedStyle(canvas.getByTestId('data-table-container')).borderTopWidth).toBe('0px');
    const header = canvas.getByRole('columnheader', { name: 'Name' });
    const row = canvas.getByRole('cell', { name: 'Beta' });
    const selected = canvas.getByRole('cell', { name: 'Alpha' });
    const paints = readPresetStyles(() => ({
      header: getComputedStyle(header).borderBottomWidth,
      row: getComputedStyle(row).borderBottomWidth,
      sticky: [header, row, selected].map((cell) => {
        const { position, backgroundColor } = getComputedStyle(cell);
        return { position, backgroundColor };
      }),
    }));
    for (const { header, row, sticky } of [paints.shadcnLight, paints.shadcnDark]) {
      expect.soft(header).toBe('2px');
      expect.soft(row).toBe('1px');
      for (const { position, backgroundColor } of sticky) {
        expect.soft(position).toBe('sticky');
        expect.soft(backgroundColor).toMatch(/^(?:rgb|oklch)\([^/]+\)$/);
      }
    }
  },
};


export const NestedLegacy = {
  render: () => (
    <VanguardThemeProvider config={{ preset: 'default', ownSwitch: true }}>
      <DataTable appearance="framed" testId="outer-data-table">
        <DataTableBody>
          <DataTableRow>
            <DataTableCell>
              <VanguardThemeProvider config={{ behaviour: { 'table.rendering': 'legacy' } }}>
                <DataTable appearance="framed" testId="inner-data-table" caption="Hidden inner caption">
                  <DataTableBody><DataTableRow><DataTableCell>Nested row</DataTableCell></DataTableRow></DataTableBody>
                </DataTable>
              </VanguardThemeProvider>
            </DataTableCell>
          </DataTableRow>
        </DataTableBody>
      </DataTable>
    </VanguardThemeProvider>
  ),
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const outer = canvas.getByTestId('outer-data-table-container');
    const inner = canvas.getByTestId('inner-data-table-container');
    expect(getComputedStyle(outer).borderTopWidth).toBe('1px');
    expect(getComputedStyle(inner).borderTopWidth).toBe('0px');
    expect(getComputedStyle(within(inner).getByRole('cell')).padding).toBe('12px 16px');
    expect(canvas.queryByText('Hidden inner caption')).not.toBeInTheDocument();
  },
};
