import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Text } from '@vanguard/Text/Text';
import { expect, within } from 'storybook/test';

import { InsightsReportCard } from './InsightsReportCard';

export default { title: 'Vanguard/InsightsReportCard/Hostless' };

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
          <thead><tr><th className="vanguard-table-cell"><Text>Keyword</Text></th></tr></thead>
          <tbody><tr><td><Text>Local bakery</Text></td></tr></tbody>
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
