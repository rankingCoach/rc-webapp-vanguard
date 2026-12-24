import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { InsightsPhoneRows } from './InsightsPhoneRows';

export default { title: 'Vanguard/InsightsPhoneRows/Hostless' };

export const RowInk: StoryObj = {
  beforeEach: withoutStorybookTheme,
  parameters: { viewport: { options: { phone: { name: 'Phone', styles: { width: '390px', height: '844px' } } } } },
  globals: { viewport: { value: 'phone', isRotated: false } },
  render: () => (
    <>
      <InsightsPhoneRows testId="insights" isLoading={false} rows={[{ id: 'coffee', name: 'Coffee shop', figures: [{ key: 'clicks', label: 'Clicks', value: 24 }] }]} />
      <div data-testid="roles" style={{ color: 'var(--vgk-role-fg)', borderColor: 'var(--vgk-role-fg-muted)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const ink = (text: string) => getComputedStyle(canvas.getByText(text)).color;
    const look = readPresetStyles(() => {
      const expected = getComputedStyle(canvas.getByTestId('roles'));
      return {
        label: ink('Clicks') === expected.borderColor,
        name: ink('Coffee shop') === expected.color,
        value: ink('24') === expected.color,
      };
    });
    const wanted = { label: true, name: true, value: true };
    expect.soft(look.defaultLookLight).toEqual(wanted);
    expect(look.defaultLookDark).toEqual(wanted);
  },
};
