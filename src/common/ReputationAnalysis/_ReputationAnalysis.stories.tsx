import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { ReputationAnalysis } from './ReputationAnalysis';

const meta = {
  title: 'Components/ReputationAnalysis',
  component: ReputationAnalysis,
  args: { state: 'ready', topic: <p>Customers praise the prompt service.</p>, onViewInsights: fn() },
} satisfies Meta<typeof ReputationAnalysis>;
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
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Customers praise the prompt service.')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'View insights' }));
    await expect(args.onViewInsights).toHaveBeenCalledOnce();
  },
};
export const DesignLanguage: Story = {
  ...Classic,
  beforeEach: look(true),
  globals: { theme: 'dark' },
  args: { layout: 'cards', onViewInsights: fn() },
};
