import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
import { Avatar } from './Avatar';

const meta = { title: 'Vanguard/Avatar/Hostless', component: Avatar } satisfies Meta<typeof Avatar>;
export default meta;
type Story = StoryObj<typeof Avatar>;

export const OutlineAndNotification: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div style={{ display: 'flex', gap: 16 }}>
      <div data-testid="regular-avatar"><Avatar name="Rowan Chen" hasNotifications /></div>
      <div data-testid="static-avatar"><Avatar name="Tariq Evans" noHover /></div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const regular = within(canvas.getByTestId('regular-avatar')).getByTestId('avatar-name-test-id');
    const fixed = within(canvas.getByTestId('static-avatar')).getByTestId('avatar-name-test-id');
    const dot = within(regular).getByTestId('avatar-notifications-test-id');
    const border = (avatar: HTMLElement) => getComputedStyle(avatar).borderTopColor;
    const rest = readPresetStyles(() => [border(regular), getComputedStyle(dot).backgroundColor]);
    expect.soft(rest.defaultLookLight).toEqual(['oklch(0.922 0 0)', 'oklch(0.577 0.245 27.325)']);
    expect.soft(rest.defaultLookDark).toEqual(['oklch(1 0 0 / 0.1)', 'oklch(0.704 0.191 22.216)']);
    const widths = readPresetStyles(() => getComputedStyle(regular).borderTopWidth);
    expect.soft(widths.defaultLookLight).toBe('1px');
    expect.soft(widths.defaultLookDark).toBe('1px');
    await userEvent.hover(regular);
    const interactive = readPresetStyles(() => border(regular));
    expect.soft(interactive.defaultLookLight).toBe('oklch(0.205 0 0)');
    expect.soft(interactive.defaultLookDark).toBe('oklch(0.922 0 0)');
    await userEvent.hover(fixed);
    const staticHover = readPresetStyles(() => border(fixed));
    expect(staticHover.defaultLookLight).toBe(rest.defaultLookLight[0]);
    expect(staticHover.defaultLookDark).toBe(rest.defaultLookDark[0]);
  },
};

export const HostlessInitialsInk: Story = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previous = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      if (previous === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previous);
      restoreTheme();
    };
  },
  render: () => (
    <>
      <Avatar name="Rowan Chen" />
      <span data-testid="ink-reference" style={{ color: 'color-mix(in oklab, var(--vgk-role-fg-muted), var(--vgk-role-fg) 12%)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const initials = within(canvasElement).getByText('RC');
    const reference = within(canvasElement).getByTestId('ink-reference');
    const ink = readPresetStyles(() => [getComputedStyle(initials).color, getComputedStyle(reference).color]);
    for (const [actual, expected] of [ink.defaultLookLight, ink.defaultLookDark]) expect(actual).toBe(expected);

    const avatar = within(canvasElement).getByTestId('avatar-name-test-id');
    avatar.style.setProperty('--vgk-avatar-initials-ink', 'var(--vgk-role-fg)');
    try {
      const restored = readPresetStyles(() => getComputedStyle(initials).color);
      expect(restored.defaultLookLight).toBe('oklch(0.145 0 0)');
      expect(restored.defaultLookDark).toBe('oklch(0.985 0 0)');
    } finally {
      avatar.style.removeProperty('--vgk-avatar-initials-ink');
    }

    const host = within(canvasElement).getByTestId('avatar-name-test-id').parentElement!;
    host.style.setProperty('--n000', '#123456');
    try {
      const hosted = readPresetStyles(() => getComputedStyle(initials).color);
      expect(hosted.defaultLookLight).toBe('rgb(18, 52, 86)');
      expect(hosted.defaultLookDark).toBe('rgb(18, 52, 86)');
    } finally {
      host.style.removeProperty('--n000');
    }
  },
};

export const InitialsBacking: Story = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      if (previousLook === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previousLook);
      restoreTheme();
    };
  },
  render: () => (
    <>
      <Avatar name="Rowan Chen" clearIcon="initials" />
      <Avatar name="Tariq Evans" bgColor="--p500" />
    </>
  ),
  play: async ({ canvasElement }) => {
    const avatars = within(canvasElement).getAllByTestId('avatar-name-test-id');
    const readFill = () => avatars.map((avatar) => getComputedStyle(avatar).backgroundColor);
    const paint = readPresetStyles(readFill);
    expect.soft(paint.defaultLookLight).toEqual(['oklch(0.97 0 0)', 'oklch(0.97 0 0)']);
    expect.soft(paint.defaultLookDark).toEqual(['oklch(0.269 0 0)', 'oklch(0.269 0 0)']);

    canvasElement.style.setProperty('--s400', 'rgb(81, 92, 103)');
    canvasElement.style.setProperty('--p500', 'rgb(28, 39, 50)');
    try {
      const expected = ['rgb(81, 92, 103)', 'rgb(28, 39, 50)'];
      const brand = readPresetStyles(readFill);
      expect.soft(brand.defaultLookLight).toEqual(expected);
      expect.soft(brand.defaultLookDark).toEqual(expected);
      const legacy = () => avatars.map((avatar) => avatar.style.backgroundColor);
      document.body.setAttribute('data-design-language', '');
      await waitFor(() => expect(legacy()).toEqual(['var(--s400)', 'var(--p500)']));
      expect(readFill()).toEqual(expected);
      document.body.removeAttribute('data-design-language');
      await waitFor(() => expect(legacy()).toEqual(['var(--s400)', 'var(--p500)']));
      expect(readFill()).toEqual(expected);
    } finally {
      canvasElement.style.removeProperty('--s400');
      canvasElement.style.removeProperty('--p500');
    }
  },
};
