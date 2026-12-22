import type { StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { ListItem } from './ListItem/ListItem';

export default { title: 'Vanguard/ListItems/Hostless' };

export const RowPaint: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <ul>
      <ListItem item={{ title: 'First listing', highlighted: true }} scrollIntoView />
      <ListItem item={{ title: 'Second listing' }} hoverable />
      <li data-testid="warning-role" hidden style={{ color: 'var(--vgk-role-warn-fg)' }} />
    </ul>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const [selected, hoverable] = canvas.getAllByRole('listitem');
    const warning = canvas.getByTestId('warning-role');
    selected.style.transition = 'none';
    hoverable.style.transition = 'none';
    const painted = (color: string) => color !== 'rgba(0, 0, 0, 0)';
    const atRest = readPresetStyles(() => ({
      row: painted(getComputedStyle(selected).backgroundColor),
      highlightStyle: getComputedStyle(selected).borderLeftStyle,
      highlightColor: getComputedStyle(selected).borderLeftColor,
      warningColor: getComputedStyle(warning).color,
    }));
    await userEvent.hover(selected);
    const withSelectedHover = readPresetStyles(() => painted(getComputedStyle(selected).backgroundColor));
    await userEvent.hover(hoverable);
    const withHover = readPresetStyles(() => painted(getComputedStyle(hoverable).backgroundColor));
    for (const { row, highlightStyle, highlightColor, warningColor } of [atRest.defaultLookLight, atRest.defaultLookDark]) {
      expect.soft(row).toBe(true);
      expect.soft(highlightStyle).toBe('solid');
      expect.soft(highlightColor).toBe(warningColor);
    }
    expect.soft([withSelectedHover.defaultLookLight, withSelectedHover.defaultLookDark]).toEqual([true, true]);
    expect([withHover.defaultLookLight, withHover.defaultLookDark]).toEqual([true, true]);
  },
};
