import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, fn, userEvent, within } from 'storybook/test';
import { IconNames } from '@vanguard/Icon/IconNames';
import { StatusInfo } from './StatusInfo';
import styles from './StatusInfo.module.scss';

const meta = {
  title: 'Components/StatusInfo',
  component: StatusInfo,
  args: {
    title: 'Campaign overview',
    description: 'Budget %amount%',
    formattedBudgetAmount: '$50.00',
    status: 'ACTIVE',
    badgeStatus: 'success',
    statusLabel: 'Active',
    statusIcon: IconNames.check,
    button: 'Pause campaign',
    buttonCta: fn(),
  },
} satisfies Meta<typeof StatusInfo>;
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

const dark = { beforeEach: look(true), globals: { theme: 'dark' } };

export const Classic: Story = {
  beforeEach: look(false),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Budget $50.00')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Pause campaign' }));
    await expect(args.buttonCta).toHaveBeenCalledOnce();
  },
};
export const StatusRow: Story = {
  ...dark,
  args: { statusRow: true, buttonCta: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('ga-status-tag')).toHaveTextContent('Active');
    await userEvent.click(canvas.getByRole('button', { name: 'Pause campaign' }));
    await expect(args.buttonCta).toHaveBeenCalledOnce();
  },
};
export const RequestedPause: Story = {
  ...dark,
  args: { statusRow: true, requestedStatus: 'PAUSED' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('You have requested to pause the campaign!')).toBeVisible();
    await expect(canvas.getByTestId('ga-status-tag')).toHaveTextContent('Active');
    await expect(canvas.queryByRole('button', { name: 'Pause campaign' })).toBeNull();
  },
};

export const HostlessStatusInk: Story = {
  args: { statusRow: true },
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const restoreLook = look(true)();
    return () => { restoreLook(); restoreTheme(); };
  },
  play: ({ canvasElement }) => {
    const title = canvasElement.querySelector(`.${styles.dlTitle}`)!;
    const sentence = canvasElement.querySelector(`.${styles.dlSentence}`)!;
    const paint = readPresetStyles(() => [getComputedStyle(title).color, getComputedStyle(sentence).color]);
    expect.soft(paint.defaultLookLight).toEqual(['oklch(0.145 0 0)', 'oklch(0.556 0 0)']);
    expect(paint.defaultLookDark).toEqual(['oklch(0.985 0 0)', 'oklch(0.708 0 0)']);
  },
};
