import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, fn, userEvent, within } from 'storybook/test';
import { DisapprovalReasons } from './DisapprovalReasons';

const meta = {
  title: 'Components/StatusInfo/DisapprovalReasons',
  component: DisapprovalReasons,
} satisfies Meta<typeof DisapprovalReasons>;
export default meta;
type Story = StoryObj<typeof meta>;

export const NoReasons: Story = {
  render: () => (
    <div data-testid="disapproval-fixture">
      <DisapprovalReasons />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTestId('disapproval-fixture')).toBeEmptyDOMElement();
  },
};
export const WithReason: Story = {
  args: { disapprovalReasons: ['Unsupported claim'], onReadReason: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Unsupported claim')).toBeVisible();
    await userEvent.click(canvas.getByText('Read more about the issue'));
    await expect(args.onReadReason).toHaveBeenCalledWith('Unsupported claim');
  },
};

export const HostlessReasonLink: Story = {
  args: WithReason.args,
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement }) => {
    const label = within(canvasElement).getByText('Read more about the issue');
    const readInk = () => getComputedStyle(label).color;
    const paint = readPresetStyles(readInk);
    expect.soft(paint.defaultLookLight).toBe('oklch(0.205 0 0)');
    expect.soft(paint.defaultLookDark).toBe('oklch(0.922 0 0)');

    canvasElement.style.setProperty('--brand-color', 'rgb(141, 218, 183)');
    try {
      const brand = readPresetStyles(readInk);
      expect.soft(brand.defaultLookLight).toBe('rgb(141, 218, 183)');
      expect(brand.defaultLookDark).toBe('rgb(141, 218, 183)');
    } finally {
      canvasElement.style.removeProperty('--brand-color');
    }
  },
};
