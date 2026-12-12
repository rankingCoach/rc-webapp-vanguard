import { userEvent } from '@test-utils/storybook-browser-events';
import type { StoryObj } from '@storybook/react-vite';
import { expectFocusOutlineInEveryLook, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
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

export const KeyboardListDisclosure: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <button type="button">Before list</button>
      <List type="none" listElements={[{ content: 'First feature' }, { content: 'Second feature' }]} limit={1} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const disclosure = canvasElement.querySelector<HTMLElement>('[data-slot="cta-with-icon"]')!;
    canvas.getByRole('button', { name: 'Before list' }).focus();
    await userEvent.tab();
    expectFocusOutlineInEveryLook(disclosure);
    expect(canvas.getByRole('button', { name: 'Show all features' })).toBe(disclosure);
    expect(disclosure).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard('{Enter}');
    expect(disclosure).toHaveAccessibleName('Show less');
    expect(disclosure).toHaveAttribute('aria-expanded', 'true');
    expect(disclosure).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(disclosure).toHaveAccessibleName('Show all features');
    expect(disclosure).toHaveAttribute('aria-expanded', 'false');
    expect(disclosure).toHaveFocus();
  },
};
