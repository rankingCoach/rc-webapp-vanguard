import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { userEvent } from '@test-utils/storybook-browser-events';
import { expect, within } from 'storybook/test';

import { Link } from './Link';

export default { title: 'Vanguard/Link/Hostless' };

export const DisabledInk: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Link href="/profile" disabled>Business profile</Link>
      <Link href="/settings">Account settings</Link>
      <span data-testid="role" style={{ color: 'var(--dl-fg-muted)', borderColor: 'var(--dl-accent)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const target = canvas.getByRole('link', { name: 'Business profile' });
    const role = canvas.getByTestId('role');
    const active = canvas.getByText('Account settings');
    const disabled = canvas.getByText('Business profile');
    const paint = readPresetStyles(() => ({
      inactiveLink: getComputedStyle(target).color === getComputedStyle(role).color,
      inactiveText: getComputedStyle(disabled).color === getComputedStyle(role).color,
      activeText: getComputedStyle(active).color === getComputedStyle(role).borderColor,
    }));
    const wanted = { inactiveLink: true, inactiveText: true, activeText: true };
    expect.soft(paint.shadcnLight).toEqual(wanted);
    expect(paint.shadcnDark).toEqual(wanted);
  },
};

export const HoverUnderline: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => <Link href="/settings">Account settings</Link>,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const label = canvas.getByText('Account settings');
    const decoration = () => getComputedStyle(label).textDecorationLine;
    expect(readPresetStyles(decoration).shadcnLight).toBe('none');
    await userEvent.hover(canvas.getByRole('link'));
    expect(readPresetStyles(decoration)).toEqual({
      designLanguageLight: 'none',
      designLanguageDark: 'none',
      shadcnLight: 'underline',
      shadcnDark: 'underline',
    });
  },
};
