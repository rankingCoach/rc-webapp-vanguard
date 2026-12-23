import type { StoryObj } from '@storybook/react-vite';
import { expectClassicPaint, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { TEXT_INK, TEXT_INK_LIGHT } from '@helpers/text-ink';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { expect, within } from 'storybook/test';

import { InsightsReportCard } from './InsightsReportCard';

export default { title: 'Vanguard/InsightsReportCard/Hostless' };

// The card gives these props to the texts Vanguard's Table renders; a caller's own Text sets them itself.
const column = { type: TextTypes.textCaption, fontWeight: FontWeights.bold, color: TEXT_INK_LIGHT };
const firstCell = { type: TextTypes.textHelp, fontWeight: FontWeights.bold, color: TEXT_INK };

export const ReportInk: StoryObj = {
  beforeEach: () => {
    const restore = withoutStorybookTheme();
    const old = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      restore();
      if (old === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', old);
    };
  },
  render: () => (
    <>
      <InsightsReportCard title="Keyword trends">
        <table>
          <thead><tr><th className="vanguard-table-cell"><Text {...column}>Keyword</Text></th></tr></thead>
          <tbody><tr><td><Text {...firstCell}>Local bakery</Text></td></tr></tbody>
        </table>
      </InsightsReportCard>
      <InsightsReportCard title="Search volume" card={false}><div>Chart placeholder</div></InsightsReportCard>
      <div data-testid="roles" style={{ color: 'var(--vgk-role-fg)', borderColor: 'var(--vgk-role-fg-muted)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const roles = canvas.getByTestId('roles');
    const ink = (text: string) => getComputedStyle(canvas.getByText(text)).color;
    const reads = readPresetStyles(() => {
      const { color, borderColor } = getComputedStyle(roles);
      return {
        cardTitle: ink('Keyword trends') === color,
        sectionTitle: ink('Search volume') === color,
        column: ink('Keyword') === borderColor,
        cell: ink('Local bakery') === color,
      };
    });
    const wanted = { cardTitle: true, sectionTitle: true, column: true, cell: true };
    expect.soft(reads.defaultLookLight).toEqual(wanted);
    expect(reads.defaultLookDark).toEqual(wanted);
  },
};

export const ReportTable: StoryObj = {
  render: () => (
    <InsightsReportCard title="Keyword trends">
      <table>
        <thead>
          <tr>
            <th className="vanguard-table-cell"><div><Text {...column}>Keyword</Text></div></th>
            <th className="vanguard-table-cell"><div><Text {...column}>Clicks</Text></div></th>
          </tr>
        </thead>
        <tbody>
          <tr><td><Text {...firstCell}>Local bakery</Text></td><td><div><Text>1,284</Text></div></td></tr>
          <tr><td><Text {...firstCell}>Cake to order</Text></td><td><div><Text>96</Text></div></td></tr>
        </tbody>
      </table>
    </InsightsReportCard>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Keyword')).toHaveStyle({ fontSize: '12px', fontWeight: '700' });
    await expect(canvas.getByText('Local bakery')).toHaveStyle({ fontSize: '14px', fontWeight: '700' });
    await expectClassicPaint(canvasElement, 'report table');
  },
};

export const ReportTableDark: StoryObj = { ...ReportTable, globals: { theme: 'dark' } };
