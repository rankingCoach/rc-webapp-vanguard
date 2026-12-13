import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { BusinessConnectAccountsBoard } from './BusinessConnectAccountsBoard';

import styles from './BusinessConnectAccountsBoard.module.scss';

const meta = {
  title: 'Components/BusinessConnectAccountsBoard',
  component: BusinessConnectAccountsBoard,
  args: { services: { facebook: <button>Connect Facebook</button>, google: <button>Connect Google</button> } },
} satisfies Meta<typeof BusinessConnectAccountsBoard>;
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

export const Classic: Story = {
  beforeEach: look(false),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Connect Google' })).toBeVisible();
    await expect(canvas.queryByTestId('connections-card-google')).not.toBeInTheDocument();
  },
};
export const DesignLanguage: Story = {
  beforeEach: look(true),
  globals: { theme: 'dark' },
  args: { layout: 'cards' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(within(canvas.getByTestId('connections-card-google')).getByRole('button')).toBeVisible();
  },
};

export const HostlessConnectionPanelBorder: Story = {
  beforeEach: withoutStorybookTheme,
  args: {
    services: {
      google: <div className={styles.directory} data-testid="google-panel"><button>Connect Google</button></div>,
    },
  },
  play: ({ canvasElement }) => {
    const panel = within(canvasElement).getByTestId('google-panel');
    const outline = readPresetStyles(() => getComputedStyle(panel).borderTopWidth);
    expect(outline.defaultLookLight).toBe('1px');
    expect(outline.defaultLookDark).toBe('1px');
  },
};
