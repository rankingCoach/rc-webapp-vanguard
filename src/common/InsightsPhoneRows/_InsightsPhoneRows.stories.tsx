import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { InsightsPhoneRows } from './InsightsPhoneRows';

const meta = {
  title: 'Components/InsightsPhoneRows',
  component: InsightsPhoneRows,
  args: {
    testId: 'insights',
    isLoading: false,
    rows: [
      {
        id: 'coffee',
        name: 'Coffee shop',
        figures: [
          { key: 'clicks', label: 'Clicks', value: 24 },
          { key: 'cpc', label: 'Cost Per Click', value: '€0.34' },
          { key: 'cost', label: 'Costs' },
        ],
      },
    ],
  },
  parameters: {
    viewport: {
      options: { phone: { name: 'Phone', styles: { width: '390px', height: '844px' } } },
    },
  },
} satisfies Meta<typeof InsightsPhoneRows>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Phone: Story = {
  globals: { viewport: { value: 'phone', isRotated: false } },
  play: async ({ canvasElement }) => {
    const row = within(canvasElement).getByTestId('insights-row');
    await expect(within(row).getByText('Coffee shop')).toBeInTheDocument();
    await expect(within(row).getByTestId('insights-row-cost')).toHaveTextContent('Costs–');
  },
};
