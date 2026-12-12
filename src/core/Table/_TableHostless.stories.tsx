import cellStyles from './TableCell/TableCell.module.scss';
import pagination from './TableFooter/FooterPagination/FooterPagination.module.scss';
import showMore from './TableFooter/FooterShowMore/FooterShowMore.module.scss';
import footerStyles from './TableFooter/TableFooter.module.scss';
import headStyles from './TableHeader/TableHeader.module.scss';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { userEvent } from '@test-utils/storybook-browser-events';
import { expect, within } from 'storybook/test';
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
      {['--dl-line', '--dl-surface-variant', '--dl-background', '--dl-accent', '--dl-fg-muted'].map((role) => (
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
        headBorder: role('--dl-line'),
        cellBorder: role('--dl-line'),
        headGrey: role('--dl-surface-variant'),
        cellGrey: role('--dl-surface-variant'),
        headSticky: role('--dl-background'),
        cellSticky: role('--dl-background'),
        footerLink: role('--dl-accent'),
        footerLinkDisabled: role('--dl-fg-muted'),
        paginationLink: role('--dl-accent'),
        paginationLinkDisabled: role('--dl-fg-muted'),
        showMoreLink: role('--dl-accent'),
        showMoreLinkDisabled: role('--dl-fg-muted'),
      },
      seams: [css('head-sticky', '::after').backgroundImage, css('cell-sticky', '::after').backgroundImage],
    });
    const styles = readPresetStyles(read);
    for (const look of [styles.shadcnLight, styles.shadcnDark]) {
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
    const read = () => {
      const { outlineWidth, outlineColor, outlineStyle } = getComputedStyle(sort);
      return [outlineWidth, outlineColor, outlineStyle];
    };
    const views = readPresetStyles(read);
    expect(views.shadcnLight).toEqual(['3px', 'oklch(0.708 0 0 / 0.5)', 'solid']);
    expect(views.shadcnDark).toEqual(['3px', 'oklch(0.556 0 0 / 0.5)', 'solid']);

    const host = canvas.getByTestId('sort-theme');
    host.style.setProperty('--fn-brd-cta', '#123456');
    try {
      const hosted = readPresetStyles(read);
      expect(hosted.shadcnLight).toEqual(['3px', 'rgb(18, 52, 86)', 'solid']);
      expect(hosted.shadcnDark).toEqual(['3px', 'rgb(18, 52, 86)', 'solid']);
    } finally {
      host.style.removeProperty('--fn-brd-cta');
    }
  },
};
