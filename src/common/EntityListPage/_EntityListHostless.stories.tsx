import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
import table from './EntityListTable/EntityListTable.module.scss';
import toolbar from './EntityListToolbar/EntityListToolbar.module.scss';
import { StoryHost } from './stories/_EntityListPage.default';
import { CAMPAIGN_DATA } from './stories/_fixtures/campaign.data';

const meta = { title: 'Vanguard/Entity List Page/Hostless' } satisfies Meta;
export default meta;
type Story = StoryObj;

export const StickySurfacesAndTableRules: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <StoryHost
      controlsKey="story.entityList.hostless"
      controls={{ dataset: CAMPAIGN_DATA, latencyMs: 0 }}
      configOverrides={{ onRowClick: () => undefined }}
      pageProps={{ stickyToolbar: true }}
      withGridCard={false}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('Marketing Campaigns');
    await waitFor(() => expect(canvasElement.querySelector('.' + table.row)).toBeTruthy());
    const sticky = canvasElement.querySelector('.' + toolbar.toolbarSticky)!;
    const header = canvasElement.querySelector('.' + table.stickyHeader)!;
    const row = canvasElement.querySelector<HTMLElement>('.' + table.row)!;
    const actions = row.querySelector('.' + table.stickyRight)!;
    const palette = readPresetStyles(() => {
      const rowStyle = getComputedStyle(row);
      return [
        getComputedStyle(sticky).backgroundColor,
        getComputedStyle(header).backgroundColor,
        rowStyle.borderBottomColor,
        rowStyle.borderBottomWidth,
      ];
    });
    expect.soft(palette.defaultLookLight).toEqual(['oklch(1 0 0)', 'oklch(1 0 0)', 'oklch(0.922 0 0)', '1px']);
    expect(palette.defaultLookDark).toEqual(['oklch(0.205 0 0)', 'oklch(0.205 0 0)', 'oklch(1 0 0 / 0.1)', '1px']);

    row.style.transition = 'none';
    await userEvent.hover(row);
    const hovered = readPresetStyles(() => {
      const cell = getComputedStyle(actions);
      return {
        fill: cell.backgroundColor,
        tint: getComputedStyle(row).backgroundColor,
        layers: cell.backgroundImage,
      };
    });
    expect(hovered.defaultLookLight.fill).toBe('oklch(1 0 0)');
    expect(hovered.defaultLookDark.fill).toBe('oklch(0.205 0 0)');
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      const { tint, layers } = hovered[scheme];
      expect(tint).not.toBe('rgba(0, 0, 0, 0)');
      expect(layers).toContain(tint);
    }
  },
};
