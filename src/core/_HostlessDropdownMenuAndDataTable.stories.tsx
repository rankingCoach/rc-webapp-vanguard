import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import table from './DataTable/DataTable.module.scss';
import menu from './DropdownMenu/DropdownMenu.module.scss';

/**
 * Hostless default look, C–D DropdownMenu, DataTable: with no host theme these parts paint from Vanguard's roles (host variable
 * first). Expected values are read from role probes in the same look and scheme.
 */
const meta = { title: 'Vanguard/Hostless/C–D DropdownMenu, DataTable' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const ROLES = [
  '--vgk-role-surface',
  '--vgk-role-surface-variant',
  '--vgk-role-fg',
  '--vgk-role-fg-muted',
  '--vgk-role-line',
] as const;
const TRANSPARENT = 'rgba(0, 0, 0, 0)';

export const HostlessLightAndDark: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div>
      <div data-popper-placement="top">
        <div className={menu.arrow} data-testid="arrow-top" />
      </div>
      <table className={table.table} data-testid="dt">
        <thead className={table.head}>
          <tr>
            <th className={table.cell} data-testid="dt-head-cell" />
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className={table.cell} data-testid="dt-cell" />
          </tr>
        </tbody>
      </table>
      {ROLES.map((role) => (
        <span key={role} data-probe={role} style={{ color: `var(${role})` }} />
      ))}
    </div>
  ),
  play: ({ canvasElement }) => {
    const css = (id: string) => getComputedStyle(canvasElement.querySelector(`[data-testid="${id}"]`)!);
    const role = (name: (typeof ROLES)[number]) =>
      getComputedStyle(canvasElement.querySelector(`[data-probe="${name}"]`)!).color;
    const read = () => ({
      got: {
        arrowTop: css('arrow-top').borderTopColor,
        arrowSide: css('arrow-top').borderLeftColor,
        dtInk: css('dt').color,
        dtCellBorder: css('dt-cell').borderBottomColor,
        dtCell: css('dt-cell').backgroundColor,
        dtHeadInk: css('dt-head-cell').color,
        dtHead: css('dt-head-cell').backgroundColor,
      },
      want: {
        arrowTop: role('--vgk-role-surface'),
        arrowSide: TRANSPARENT,
        dtInk: role('--vgk-role-fg'),
        dtCellBorder: role('--vgk-role-line'),
        dtCell: role('--vgk-role-surface'),
        dtHeadInk: role('--vgk-role-fg-muted'),
        dtHead: role('--vgk-role-surface-variant'),
      },
    });
    const styles = readPresetStyles(read);
    expect.soft(styles.defaultLookLight.got).toEqual(styles.defaultLookLight.want);
    expect.soft(styles.defaultLookDark.got).toEqual(styles.defaultLookDark.want);
  },
};
