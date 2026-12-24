import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { expect, within } from 'storybook/test';
import { Button, ButtonSizes, ButtonTypes } from '../Button/Button';
import { DataTableRowsPerPage, DataTableSelectionCount } from '../_internal/data-table-controls/DataTableControls';
import { Table } from '../Table/Table';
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
        toolbar={<Button type={ButtonTypes.secondary} size={ButtonSizes.small}>Filter</Button>}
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
    const filter = canvas.getByRole('button', { name: 'Filter' });
    expect(filter).toBeVisible();
    expect(filter).toHaveAttribute('data-slot', 'button');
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
    expect(document.body).toHaveAttribute('data-design-language', 'default');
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
    for (const { header, row, sticky } of [paints.defaultLookLight, paints.defaultLookDark]) {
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
      <div style={{ fontSize: '17px', lineHeight: '25px' }}>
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
      </div>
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
    const legacy = getComputedStyle(canvas.getByTestId('inner-data-table'));
    expect.soft(legacy.fontSize).toBe('17px');
    expect.soft(legacy.lineHeight).toBe('25px');
  },
};

export const ModernDarkSelection = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <VanguardThemeProvider config={{ preset: 'classic', ownSwitch: true, behaviour: { 'table.rendering': 'modern' } }}>
      <DataTable stickyFirstColumn>
        <DataTableBody>
          <DataTableRow selected><DataTableCell>Selected</DataTableCell><DataTableCell>Selected content</DataTableCell></DataTableRow>
          <DataTableRow><DataTableCell>Unselected</DataTableCell><DataTableCell>Unselected content</DataTableCell></DataTableRow>
          <DataTableRow hover><DataTableCell>Hover</DataTableCell><DataTableCell>Hover content</DataTableCell></DataTableRow>
        </DataTableBody>
      </DataTable>
    </VanguardThemeProvider>
  ),
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const pinned = canvas.getByRole('cell', { name: /^Selected$/ });
    const selected = canvas.getByRole('cell', { name: 'Selected content' });
    const normal = canvas.getByRole('cell', { name: 'Unselected content' });
    const read = () => ({
      pinned: getComputedStyle(pinned).backgroundColor,
      layer: getComputedStyle(pinned).backgroundImage,
      selected: getComputedStyle(selected).backgroundColor,
      normal: getComputedStyle(normal).backgroundColor,
    });

    const pixel = document.createElement('canvas').getContext('2d')!;
    const rgb = (color: string) => {
      pixel.fillStyle = color;
      pixel.fillRect(0, 0, 1, 1);
      return Array.from(pixel.getImageData(0, 0, 1, 1).data);
    };

    // The rc dark palette uses the same value for surface and hover.
    canvasElement.style.setProperty('--fn-bg-surface', '#18212f');
    canvasElement.style.setProperty('--fn-bg-hov-n-gl', '#18212f');
    canvasElement.style.setProperty('--fn-fg-light', '#b9c5d8');
    try {
      const hosted = readPresetStyles(read).designLanguageDark;
      expect.soft(rgb(hosted.selected)).not.toEqual(rgb(hosted.normal));
      expect.soft(hosted.pinned).toBe(hosted.normal);
      expect.soft(hosted.layer).toContain(hosted.selected);
    } finally {
      canvasElement.style.removeProperty('--fn-bg-surface');
      canvasElement.style.removeProperty('--fn-bg-hov-n-gl');
      canvasElement.style.removeProperty('--fn-fg-light');
    }

    const tint = document.body.style.getPropertyValue('--vgk-role-tint');
    document.body.style.setProperty('--vgk-role-tint', 'rgb(240 240 240 / 10%)');
    try {
      const hostless = readPresetStyles(read).defaultLookDark;
      expect.soft(hostless.selected).not.toBe(hostless.normal);
      expect.soft(hostless.pinned).toBe(hostless.normal);
      expect.soft(hostless.layer).toContain(hostless.selected);
      pixel.clearRect(0, 0, 1, 1);
      expect.soft(rgb(hostless.selected)[3]).toBeLessThan(255);
    } finally {
      if (tint) document.body.style.setProperty('--vgk-role-tint', tint);
      else document.body.style.removeProperty('--vgk-role-tint');
    }
  },
};

export const HostlessDarkRowContrast = {
  beforeEach: withoutStorybookTheme,
  render: ModernDarkSelection.render,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const cell = (name: string) => canvas.getByRole('cell', { name: new RegExp(`^${name}$`) });
    await userEvent.hover(cell('Hover content'));
    expect(cell('Hover content').closest('tr')?.matches(':hover')).toBe(true);

    const pixel = document.createElement('canvas').getContext('2d')!;
    const luminance = (element: HTMLElement) => {
      pixel.clearRect(0, 0, 1, 1);
      const { backgroundColor, backgroundImage } = getComputedStyle(element);
      pixel.fillStyle = backgroundColor;
      pixel.fillRect(0, 0, 1, 1);
      // A pinned selection uses a solid-color gradient over an opaque cell.
      const tint = /^linear-gradient\(((?:rgba?|color|oklch)\([^)]*\))/.exec(backgroundImage)?.[1];
      if (tint) {
        pixel.fillStyle = tint;
        pixel.fillRect(0, 0, 1, 1);
      }
      const [r, g, b] = Array.from(pixel.getImageData(0, 0, 1, 1).data).map((value) => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (active: HTMLElement, normal: HTMLElement) => {
      const first = luminance(active);
      const second = luminance(normal);
      return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
    };
    const read = () => ({
      selected: contrast(cell('Selected content'), cell('Unselected content')),
      pinnedSelected: contrast(cell('Selected'), cell('Unselected')),
      hover: contrast(cell('Hover content'), cell('Unselected content')),
      pinnedHover: contrast(cell('Hover'), cell('Unselected')),
    });

    const { defaultLookDark: dark, defaultLookLight: light } = readPresetStyles(read);
    expect.soft(light.selected).toBeCloseTo(1.09, 2);
    expect.soft(light.hover).toBeCloseTo(1.044, 2);
    expect.soft(dark.selected).toBeGreaterThanOrEqual(1.30);
    expect.soft(dark.hover).toBeGreaterThanOrEqual(1.11);
    expect.soft(Math.abs(dark.pinnedSelected - dark.selected)).toBeLessThanOrEqual(0.02);
    expect.soft(Math.abs(dark.pinnedHover - dark.hover)).toBeLessThanOrEqual(0.02);

    // A hosted default-look table retains the original tint even when the host only supplies a surface.
    const expected = document.createElement('span');
    canvasElement.append(expected);
    canvasElement.style.setProperty('--fn-bg-surface', '#18212f');
    try {
      expected.style.backgroundColor = 'var(--vgk-role-tint)';
      const selected = readPresetStyles(() => contrast(cell('Selected content'), expected)).defaultLookDark;
      expect.soft(selected).toBeCloseTo(1, 3);

      expected.style.backgroundColor = 'color-mix(in srgb, var(--vgk-role-tint) 50%, var(--fn-bg-surface))';
      const hover = readPresetStyles(() => contrast(cell('Hover content'), expected)).defaultLookDark;
      expect.soft(hover).toBeCloseTo(1, 3);
    } finally {
      canvasElement.style.removeProperty('--fn-bg-surface');
      expected.remove();
    }
  },
};

export const NestedLegacyTypography = {
  beforeEach: withoutStorybookTheme,
  render: () => {
    const details = (label: string) => (
      <VanguardThemeProvider config={{ behaviour: { 'table.rendering': 'legacy' } }}>
        <DataTable testId={`${label}-inherited`}>
          <DataTableBody><DataTableRow><DataTableCell>Inherited</DataTableCell></DataTableRow></DataTableBody>
        </DataTable>
        <div style={{ fontFamily: '"Courier New", monospace', fontSize: '1.25em', lineHeight: '1.5' }}>
          <DataTable testId={`${label}-local`}>
            <DataTableBody><DataTableRow><DataTableCell>Local</DataTableCell></DataTableRow></DataTableBody>
          </DataTable>
        </div>
      </VanguardThemeProvider>
    );

    return (
      <VanguardThemeProvider config={{ preset: 'classic', ownSwitch: true, behaviour: { 'table.rendering': 'modern' } }}>
        <div style={{ fontFamily: 'Georgia, serif', fontSize: '18px', lineHeight: '27px' }}>
          {details('standalone')}
          <Table hideFooter data={{
            columns: [{ alias: 'item', text: 'Item' }, { alias: 'notes', text: 'Notes' }],
            collections: [{ id: 'a', item: details('nested'), notes: 'Modern peer' }],
          }} />
        </div>
      </VanguardThemeProvider>
    );
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const font = (element: HTMLElement) => {
      const { fontFamily, fontSize, lineHeight } = getComputedStyle(element);
      return { fontFamily, fontSize, lineHeight };
    };
    const inherited = await canvas.findByTestId('nested-inherited');
    const local = await canvas.findByTestId('nested-local');
    const read = () => ({
      nested: { inherited: font(inherited), local: font(local) },
      standalone: {
        inherited: font(canvas.getByTestId('standalone-inherited')),
        local: font(canvas.getByTestId('standalone-local')),
      },
    });
    const classic = read();
    const { designLanguageLight, defaultLookLight } = readPresetStyles(read);
    for (const { nested, standalone } of [classic, designLanguageLight, defaultLookLight]) {
      expect.soft(nested).toEqual(standalone);
    }
    const peer = (await canvas.findByText('Modern peer')).closest('td')!;
    expect.soft(font(peer)).toMatchObject({ fontSize: '14px', lineHeight: '20px' });
  },
};
