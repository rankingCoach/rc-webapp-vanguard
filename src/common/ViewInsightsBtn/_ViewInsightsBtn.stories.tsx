import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { ViewInsightsBtn } from './ViewInsightsBtn';

const meta = {
  title: 'Components/ViewInsightsBtn',
  component: ViewInsightsBtn,
  args: { onViewInsights: fn() },
} satisfies Meta<typeof ViewInsightsBtn>;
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
    const button = within(canvasElement).getByRole('button', { name: 'View insights' });
    await expect(button).toBeVisible();
    await userEvent.click(button);
    await expect(args.onViewInsights).toHaveBeenCalled();
  },
};
export const DesignLanguage: Story = { ...Classic, beforeEach: look(true), globals: { theme: 'dark' } };
