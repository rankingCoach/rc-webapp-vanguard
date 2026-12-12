import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { AdsVatInfo } from './AdsVatInfo';

const meta = {
  title: 'Components/AdsVatInfo',
  component: AdsVatInfo,
  args: { formattedVatText: 'VAT not included' },
} satisfies Meta<typeof AdsVatInfo>;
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
    await expect(within(canvasElement).getByText(/net prices/)).toBeVisible();
  },
};
export const DesignLanguage: Story = {
  beforeEach: look(true),
  globals: { theme: 'dark' },
  args: { paymentFeeNotice: { text: 'Prices include a %fee%% processing fee.', replacements: { fee: 3 } } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Prices include a 3% processing fee.')).toBeVisible();
  },
};
