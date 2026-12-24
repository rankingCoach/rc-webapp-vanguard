import cellStyles from './TableCell/TableCell.module.scss';
import pagination from './TableFooter/FooterPagination/FooterPagination.module.scss';
import showMore from './TableFooter/FooterShowMore/FooterShowMore.module.scss';
import footerStyles from './TableFooter/TableFooter.module.scss';
import headStyles from './TableHeader/TableHeader.module.scss';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { userEvent } from '@test-utils/storybook-browser-events';
import { expect, waitFor, within } from 'storybook/test';
import { Table } from './Table';

/**
 * Hostless Table parts: with no host theme the default look paints row borders, grey and sticky cells, the seam shadow
 * and footer links from Vanguard's roles (host variable first); the design-language look keeps reading the host only.
 */
const meta = { title: 'Vanguard/Table/Hostless' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const cx = (...names: (string | undefined)[]) => names.filter(Boolean).join(' ');

export const Hostless: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div>
      <table>
        <thead className={headStyles.tableHead}>
          <tr>
            <th className={headStyles.tableCell} data-testid="head" />
            <th className={cx(headStyles.tableCell, headStyles.greyTheme)} data-testid="head-grey" />
            <th
              className={cx(headStyles.tableCell, headStyles.tableSticky, headStyles.tableSeamShadow)}
              data-testid="head-sticky"
            />
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className={cellStyles.tableCell} data-testid="cell" />
            <td className={cx(cellStyles.tableCell, cellStyles.tableGreyBody)} data-testid="cell-grey" />
            <td
              className={cx(cellStyles.tableCell, cellStyles.tableSticky, cellStyles.tableSeamShadow)}
              data-testid="cell-sticky"
            />
          </tr>
        </tbody>
      </table>
      <div className={footerStyles.tableFooter}>
        <span className={footerStyles.linkItem} data-testid="footer-link" />
        <span className={footerStyles.disabled}>
          <span className={footerStyles.linkItem} data-testid="footer-link-disabled" />
        </span>
      </div>
      <span className={pagination.linkColor} data-testid="pagination-link" />
      <span className={pagination.disabled}>
        <span className={pagination.linkColor} data-testid="pagination-link-disabled" />
      </span>
      <span className={showMore.linkColor} data-testid="show-more-link" />
      <span className={cx(showMore.disabled, showMore.linkColor)} data-testid="show-more-link-disabled" />
      {['--vgk-role-line', '--vgk-role-surface-variant', '--vgk-role-background', '--vgk-role-accent', '--vgk-role-fg-muted'].map((role) => (
        <span key={role} data-probe={role} style={{ color: `var(${role})` }} />
      ))}
    </div>
  ),
  play: ({ canvasElement }) => {
    const css = (id: string, pseudo?: string) =>
      getComputedStyle(canvasElement.querySelector(`[data-testid="${id}"]`)!, pseudo);
    const role = (name: string) => getComputedStyle(canvasElement.querySelector(`[data-probe="${name}"]`)!).color;
    const read = () => ({
      got: {
        headBorder: css('head').borderBottomColor,
        cellBorder: css('cell').borderBottomColor,
        headGrey: css('head-grey').backgroundColor,
        cellGrey: css('cell-grey').backgroundColor,
        headSticky: css('head-sticky').backgroundColor,
        cellSticky: css('cell-sticky').backgroundColor,
        footerLink: css('footer-link').color,
        footerLinkDisabled: css('footer-link-disabled').color,
        paginationLink: css('pagination-link').color,
        paginationLinkDisabled: css('pagination-link-disabled').color,
        showMoreLink: css('show-more-link').color,
        showMoreLinkDisabled: css('show-more-link-disabled').color,
      },
      want: {
        headBorder: role('--vgk-role-line'),
        cellBorder: role('--vgk-role-line'),
        headGrey: role('--vgk-role-surface-variant'),
        cellGrey: role('--vgk-role-surface-variant'),
        headSticky: role('--vgk-role-background'),
        cellSticky: role('--vgk-role-background'),
        footerLink: role('--vgk-role-accent'),
        footerLinkDisabled: role('--vgk-role-fg-muted'),
        paginationLink: role('--vgk-role-accent'),
        paginationLinkDisabled: role('--vgk-role-fg-muted'),
        showMoreLink: role('--vgk-role-accent'),
        showMoreLinkDisabled: role('--vgk-role-fg-muted'),
      },
      seams: [css('head-sticky', '::after').backgroundImage, css('cell-sticky', '::after').backgroundImage],
    });
    const targets = canvasElement.querySelectorAll('thead, td, [data-testid^="footer-link"], [data-testid^="pagination-link"], [data-testid^="show-more-link"]');
    const setMode = () => {
      const modern = document.body.getAttribute('data-design-language') === 'default';
      for (const target of targets) {
        const scope = target.closest('thead, td') ?? target.parentElement!;
        if (modern) scope.setAttribute('data-vg-table-rendering', 'modern');
        else scope.removeAttribute('data-vg-table-rendering');
      }
    };
    const styles = readPresetStyles(() => { setMode(); return read(); });
    const checkHostPaint = (variable: string, measure: () => string[], value = '#123456') => {
      canvasElement.style.setProperty(variable, value);
      try {
        return readPresetStyles(() => { setMode(); return measure(); }).defaultLookLight;
      } finally {
        canvasElement.style.removeProperty(variable);
      }
    };
    expect(checkHostPaint('--fn-divider-gl', () => [css('head').borderBottomColor, css('cell').borderBottomColor]))
      .toEqual(['rgb(18, 52, 86)', 'rgb(18, 52, 86)']);
    expect(checkHostPaint('--fn-bg-var', () => [css('head-grey').backgroundColor, css('cell-grey').backgroundColor]))
      .toEqual(['rgb(18, 52, 86)', 'rgb(18, 52, 86)']);
    expect(checkHostPaint('--fn-bg', () => [css('head-sticky').backgroundColor, css('cell-sticky').backgroundColor]))
      .toEqual(['rgb(18, 52, 86)', 'rgb(18, 52, 86)']);
    expect(checkHostPaint('--fn-shadow', () => [css('head-sticky', '::after').backgroundImage, css('cell-sticky', '::after').backgroundImage]))
      .not.toEqual(styles.defaultLookLight.seams);
    expect(checkHostPaint('--brand-color', () => [css('footer-link').color, css('pagination-link').color, css('show-more-link').color]))
      .toEqual(['rgb(18, 52, 86)', 'rgb(18, 52, 86)', 'rgb(18, 52, 86)']);
    expect(checkHostPaint('--fn-fg-lightest', () => [
      css('footer-link-disabled').color, css('pagination-link-disabled').color, css('show-more-link-disabled').color,
    ])).toEqual(['rgb(18, 52, 86)', 'rgb(18, 52, 86)', 'rgb(18, 52, 86)']);
    for (const element of canvasElement.querySelectorAll('[data-vg-table-rendering]')) {
      element.removeAttribute('data-vg-table-rendering');
    }
    for (const look of [styles.defaultLookLight, styles.defaultLookDark]) {
      expect.soft(look.got).toEqual(look.want);
      for (const seam of look.seams) expect.soft(seam).toContain('linear-gradient');
    }
    expect.soft(styles.designLanguageLight.got.cellGrey).toBe('rgba(0, 0, 0, 0)');
  },
};

export const SortableHeaderFocus: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="sort-theme">
      <button type="button">Before table</button>
      <Table hideFooter data={{
        columns: [{ alias: 'item', text: 'Item', sortable: true }],
        collections: [{ item: 'Sample row' }],
      }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const sort = canvas.getByRole('button', { name: 'Item' });
    canvas.getByRole('button', { name: 'Before table' }).focus();
    await userEvent.tab();
    expect(sort).toHaveFocus();
    expect(sort.matches(':focus-visible')).toBe(true);
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    await waitFor(() => expect(sort.closest('thead')).toHaveAttribute('data-vg-table-rendering', 'modern'));
    const read = () => {
      const { outlineWidth, outlineColor, outlineStyle } = getComputedStyle(sort);
      return [outlineWidth, outlineColor, outlineStyle];
    };
    const views = readPresetStyles(read);
    expect(views.defaultLookLight).toEqual(['3px', 'oklch(0.708 0 0 / 0.5)', 'solid']);
    expect(views.defaultLookDark).toEqual(['3px', 'oklch(0.556 0 0 / 0.5)', 'solid']);

    const host = canvas.getByTestId('sort-theme');
    host.style.setProperty('--fn-brd-cta', '#123456');
    try {
      const hosted = readPresetStyles(read);
      expect(hosted.defaultLookLight).toEqual(['3px', 'rgb(18, 52, 86)', 'solid']);
      expect(hosted.defaultLookDark).toEqual(['3px', 'rgb(18, 52, 86)', 'solid']);
    } finally {
      host.style.removeProperty('--fn-brd-cta');
      if (previousLook === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previousLook);
    }
  },
};
