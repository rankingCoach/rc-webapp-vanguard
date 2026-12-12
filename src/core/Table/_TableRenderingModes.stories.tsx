import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
import { VanguardThemeProvider } from '../VanguardThemeProvider/VanguardThemeProvider';
import { Table } from './Table';

export default { title: 'Vanguard/Table/Rendering Modes' };

const data = {
  columns: [{ alias: 'item', text: 'Invoice', sortable: true, sticky: true }],
  collections: [{ id: 'a', item: 'Alpha' }, { id: 'b', item: 'Beta' }],
};

const fixture = (preset: 'classic' | 'default', mode: 'legacy' | 'modern') => (
  <VanguardThemeProvider config={{ preset, ownSwitch: true, behaviour: { 'table.rendering': mode } }}>
    <Table
      caption="Invoices"
      data={data}
      clientPagination={{ pageSize: 1 }}
      rowSelection={{ getRowId: (row) => row.id, defaultSelectedIds: ['a'] }}
      testId="rendering-table"
    />
  </VanguardThemeProvider>
);

export const ModernOnClassic = {
  render: () => fixture('classic', 'modern'),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const table = canvas.getByRole('table');
    const header = canvas.getByRole('columnheader', { name: 'Invoice' });
    expect(document.body).not.toHaveAttribute('data-design-language');
    expect(table).toHaveAttribute('data-vg-table-rendering', 'modern');
    expect(canvas.getByText('Invoices').tagName).toBe('CAPTION');
    expect(header.querySelector('[data-slot=table-sort-icon]')).toBeInTheDocument();
    expect(getComputedStyle(header).height).toBe('40px');
    expect(getComputedStyle(canvas.getByTestId('rendering-table')).borderTopWidth).toBe('1px');
    const next = canvas.getByRole('button', { name: 'Next' });
    expect(getComputedStyle(next).height).toBe('32px');
    expect(getComputedStyle(next).borderTopWidth).toBe('1px');
    await waitFor(() => expect(canvas.getByRole('checkbox', { name: 'Select row Alpha' })).toBeChecked());
    const cell = canvas.getByRole('cell', { name: 'Alpha' });
    expect(getComputedStyle(cell).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(getComputedStyle(cell).backgroundImage).not.toBe('none');
  },
};

export const LegacyOnDefault = {
  beforeEach: withoutStorybookTheme,
  render: () => fixture('default', 'legacy'),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    expect(document.body).toHaveAttribute('data-design-language', 'shadcn');
    expect(canvasElement.querySelector('[data-vg-table-rendering]')).toBeNull();
    expect(canvas.queryByText('Invoices')).not.toBeInTheDocument();
    expect(canvas.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(canvas.getByText('Next').closest('[data-slot=cta-with-icon]')?.tagName).toBe('DIV');
    const header = canvas.getByRole('columnheader', { name: 'Invoice' });
    const row = await canvas.findByText('Alpha');
    const cell = row.closest('td')!;
    const next = canvas.getByText('Next');
    const accent = document.createElement('span');
    accent.style.color = 'var(--dl-accent)';
    canvasElement.append(accent);
    try {
      const paints = readPresetStyles(() => ({
        header: getComputedStyle(header).borderBottomWidth,
        row: getComputedStyle(cell).borderBottomWidth,
        sticky: [header, cell].map((cell) => getComputedStyle(cell).backgroundColor),
        linkInk: getComputedStyle(next).color,
        accent: getComputedStyle(accent).color,
      }));
      for (const { header, row, sticky, linkInk, accent } of [paints.shadcnLight, paints.shadcnDark]) {
        expect.soft(header).toBe('2px');
        expect.soft(row).toBe('1px');
        for (const fill of sticky) expect.soft(fill).toMatch(/^(?:rgb|oklch)\([^/]+\)$/);
        expect.soft(linkInk).toBe(accent);
      }
    } finally {
      accent.remove();
    }
  },
};
