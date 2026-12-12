import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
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
    expect.soft(rest.shadcnLight).toEqual(['oklch(0.922 0 0)', 'oklch(0.577 0.245 27.325)']);
    expect.soft(rest.shadcnDark).toEqual(['oklch(1 0 0 / 0.1)', 'oklch(0.704 0.191 22.216)']);
    const widths = readPresetStyles(() => getComputedStyle(regular).borderTopWidth);
    expect.soft(widths.shadcnLight).toBe('1px');
    expect.soft(widths.shadcnDark).toBe('1px');
    await userEvent.hover(regular);
    const interactive = readPresetStyles(() => border(regular));
    expect.soft(interactive.shadcnLight).toBe('oklch(0.205 0 0)');
    expect.soft(interactive.shadcnDark).toBe('oklch(0.922 0 0)');
    await userEvent.hover(fixed);
    const staticHover = readPresetStyles(() => border(fixed));
    expect(staticHover.shadcnLight).toBe(rest.shadcnLight[0]);
    expect(staticHover.shadcnDark).toBe(rest.shadcnDark[0]);
  },
};
