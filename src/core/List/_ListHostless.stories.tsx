import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { List } from './List';

export default { title: 'Vanguard/List/Hostless' };

export const ListNoteInk: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <List type="none" listElements={[{ content: 'First account' }]} headerNote="Available accounts" />
      <span data-testid="role" style={{ color: 'var(--dl-fg-muted)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const target = canvas.getByText('Available accounts');
    const role = canvas.getByTestId('role');
    const paint = readPresetStyles(() => getComputedStyle(target).color === getComputedStyle(role).color);
    expect.soft(paint.shadcnLight).toBe(true);
    expect(paint.shadcnDark).toBe(true);
  },
};
