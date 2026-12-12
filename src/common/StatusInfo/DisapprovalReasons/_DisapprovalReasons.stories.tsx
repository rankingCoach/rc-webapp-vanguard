import type { Meta, StoryObj } from '@storybook/react-vite';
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
