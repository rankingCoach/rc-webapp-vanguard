import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { userEvent } from '@test-utils/storybook-browser-events';
import { expect, fn, within } from 'storybook/test';

import { Link } from './Link';

export default { title: 'Vanguard/Link/Hostless' };

export const DisabledInk: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Link href="/profile" disabled>Business profile</Link>
      <Link href="/settings">Account settings</Link>
      <span data-testid="role" style={{ color: 'var(--vgk-role-fg-muted)', borderColor: 'var(--vgk-role-accent)' }} />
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
    expect.soft(paint.defaultLookLight).toEqual(wanted);
    expect(paint.defaultLookDark).toEqual(wanted);
  },
};

export const HoverUnderline: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => <Link href="/settings">Account settings</Link>,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const label = canvas.getByText('Account settings');
    const decoration = () => getComputedStyle(label).textDecorationLine;
    expect(readPresetStyles(decoration).defaultLookLight).toBe('none');
    await userEvent.hover(canvas.getByRole('link'));
    expect(readPresetStyles(decoration)).toEqual({
      designLanguageLight: 'none',
      designLanguageDark: 'none',
      defaultLookLight: 'underline',
      defaultLookDark: 'underline',
    });
  },
};

export const DisabledInteraction: StoryObj<typeof Link> = {
  args: { onClick: fn() },
  render: ({ onClick }) => (
    <>
      <button type="button">Before link</button>
      <Link disabled href="#disabled-link-destination" onClick={onClick}>Unavailable settings</Link>
      <button type="button">After link</button>
    </>
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const link = canvas.getByRole('link', { name: 'Unavailable settings' });
    const url = window.location.href;
    try {
      link.focus();
      await userEvent.keyboard('{Enter}');
      expect.soft(window.location.href).toBe(url);
      link.click();
      expect.soft(window.location.href).toBe(url);
      expect.soft(args.onClick).not.toHaveBeenCalled();

      canvas.getByRole('button', { name: 'Before link' }).focus();
      await userEvent.tab();
      expect.soft(canvas.getByRole('button', { name: 'After link' })).toHaveFocus();
      expect(link).toHaveAttribute('aria-disabled', 'true');
    } finally {
      if (window.location.href !== url) window.history.replaceState(null, '', url);
    }
  },
};
