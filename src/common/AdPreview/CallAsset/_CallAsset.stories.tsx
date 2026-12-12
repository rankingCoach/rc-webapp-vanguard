import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { CallAsset } from './CallAsset';

const meta = {
  title: 'Components/AdPreview/CallAsset',
  component: CallAsset,
} satisfies Meta<typeof CallAsset>;
export default meta;
type Story = StoryObj<typeof meta>;

export const NoAsset: Story = {
  render: () => (
    <div data-testid="call-asset-fixture">
      <CallAsset />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTestId('call-asset-fixture')).toBeEmptyDOMElement();
  },
};
