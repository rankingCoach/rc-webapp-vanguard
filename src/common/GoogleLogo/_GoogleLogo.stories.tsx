import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { GoogleLogo } from './GoogleLogo';

const meta = {
  title: 'Components/GoogleLogo',
  component: GoogleLogo,
  args: {
    mark: (
      <svg viewBox="0 0 12 12">
        <circle cx="6" cy="6" r="5" fill="var(--p500)" />
      </svg>
    ),
  },
} satisfies Meta<typeof GoogleLogo>;
export default meta;
type Story = StoryObj<typeof meta>;

const look = (enabled: boolean) => () => {
  const { body } = document;
  const previous = body.getAttribute('data-design-language');
  if (enabled) body.setAttribute('data-design-language', '');
  else body.removeAttribute('data-design-language');
  return () => {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
  };
};

export const Mark: Story = {
  beforeEach: look(false),
  args: { size: 20 },
  play: async ({ canvasElement }) => {
    const logo = within(canvasElement).getByTestId('google-logo');
    await expect(logo.querySelector('svg')?.getBoundingClientRect().width).toBe(20);
    await expect(logo).toHaveAttribute('aria-hidden', 'true');
  },
};
export const Tile: Story = {
  beforeEach: look(true),
  globals: { theme: 'dark' },
  args: { size: 25, tileSize: 44 },
  play: async ({ canvasElement }) => {
    const logo = within(canvasElement).getByTestId('google-logo');
    await expect(logo.getBoundingClientRect().width).toBe(44);
    await expect(logo.querySelector('svg')?.getBoundingClientRect().width).toBe(25);
    await expect(getComputedStyle(logo).backgroundColor).toBe('rgb(255, 255, 255)');
  },
};
export const RoundTile: Story = {
  ...Tile,
  args: { size: 25, tileSize: 44, isRound: true },
  play: async (context) => {
    await Tile.play?.(context);
    await expect(getComputedStyle(within(context.canvasElement).getByTestId('google-logo')).borderRadius).toBe('50%');
  },
};
