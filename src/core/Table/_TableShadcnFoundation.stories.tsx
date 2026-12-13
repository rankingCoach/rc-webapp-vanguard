import type { CSSProperties } from 'react';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { DataTable, DataTableBody, DataTableCell, DataTableHead, DataTableRow } from '@vanguard/DataTable/DataTable';
import { expect, waitFor, within } from 'storybook/test';
import { Table } from './Table';

export default { title: 'Vanguard/Table/Shadcn Foundation' };

const data = {
  columns: [{ alias: 'item', text: 'Item' }],
  collections: [{ item: 'Invoice A' }, { item: 'Invoice B' }],
};

export const Foundation = {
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
  render: () => (
    <div style={{ maxWidth: 420 }}>
      <Table testId="rich-table" data={data} hideFooter />
      <DataTable appearance="framed" testId="plain-table" aria-label="Invoices">
        <DataTableHead><DataTableRow><DataTableCell>Item</DataTableCell></DataTableRow></DataTableHead>
        <DataTableBody>
          <DataTableRow hover><DataTableCell>Invoice C</DataTableCell></DataTableRow>
          <DataTableRow><DataTableCell>Invoice D</DataTableCell></DataTableRow>
        </DataTableBody>
      </DataTable>
      <DataTable size="small" testId="compact-table">
        <DataTableBody><DataTableRow><DataTableCell>Compact</DataTableCell></DataTableRow></DataTableBody>
      </DataTable>
      <div data-testid="host-theme" style={{
        '--fn-bg-surface': 'light-dark(#ffffff, #18212f)',
        '--fn-bg-hov-n-gl': 'light-dark(#b9c5d8, #18212f)',
        '--fn-divider-gl': 'light-dark(#e6eaf0, #18212f)',
        '--fn-fg-light': 'light-dark(#506586, #b9c5d8)',
        '--text-typeface': 'serif',
      } as CSSProperties}>
        <DataTable testId="hosted-table">
          <DataTableBody><DataTableRow hover><DataTableCell>Hosted cell</DataTableCell></DataTableRow></DataTableBody>
        </DataTable>
      </div>
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const { page } = await import('vitest/browser');
    const canvas = within(canvasElement);
    const richContainer = canvas.getByTestId('rich-table');
    const rich = within(richContainer);
    const plain = within(canvas.getByTestId('plain-table'));
    const hosted = canvas.getByText('Hosted cell');
    await waitFor(() => expect(rich.getByText('Invoice A')).toBeInTheDocument());

    const readFoundation = (rowSet: ReturnType<typeof within>, container: HTMLElement) => {
      const header = rowSet.getByRole('columnheader');
      const [first, last] = rowSet.getAllByRole('cell');
      const css = getComputedStyle(first);
      return {
        frame: getComputedStyle(container).borderTopWidth,
        radius: getComputedStyle(container).borderTopLeftRadius,
        header: header.getBoundingClientRect().height,
        headerDivider: getComputedStyle(header).borderBottomWidth,
        padding: css.padding,
        typography: [css.fontSize, css.lineHeight, css.fontFamily.includes('sans-serif')],
        divider: css.borderBottomWidth,
        lastDivider: getComputedStyle(last).borderBottomWidth,
      };
    };
    const plainContainer = canvas.getByTestId('plain-table-container');
    const expected = {
      frame: '1px', radius: '8px', header: 40, headerDivider: '1px',
      padding: '8px', typography: ['14px', '20px', true], divider: '1px', lastDivider: '0px',
    };
    const layouts = readPresetStyles(() => [readFoundation(rich, richContainer), readFoundation(plain, plainContainer)]);
    expect(layouts.defaultLookLight).toEqual([expected, expected]);
    expect(layouts.defaultLookDark).toEqual([expected, expected]);
    const modes = readPresetStyles(() => ({
      compactPadding: getComputedStyle(canvas.getByText('Compact')).padding,
      unframed: getComputedStyle(canvas.getByTestId('compact-table-container')).borderTopWidth,
      hostTypeface: getComputedStyle(hosted).fontFamily,
    }));
    expect(modes.defaultLookDark).toEqual({ compactPadding: '6px 8px', unframed: '0px', hostTypeface: 'serif' });

    const colorProbe = document.createElement('canvas').getContext('2d')!;
    for (const cell of [rich.getAllByRole('cell')[0], plain.getAllByRole('cell')[0], hosted]) {
      const readSurface = () => readPresetStyles(() => {
        colorProbe.clearRect(0, 0, 1, 1);
        colorProbe.fillStyle = getComputedStyle(cell).backgroundColor;
        colorProbe.fillRect(0, 0, 1, 1);
        return colorProbe.getImageData(0, 0, 1, 1).data;
      });
      const rest = readSurface();
      await page.elementLocator(cell).hover();
      const hovered = readSurface();
      for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
        const change = Math.max(...Array.from(hovered[scheme], (channel, i) => Math.abs(channel - rest[scheme][i])));
        expect(change).toBeGreaterThan(2);
      }
      await page.elementLocator(cell).unhover();
    }
  },
};
