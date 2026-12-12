import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { DashboardStepperCard } from './DashboardStepperCard';

const meta = {
  title: 'Components/DashboardStepperCard',
  component: DashboardStepperCard,
  args: {
    steps: [
      { id: 'connect', title: 'Connect your business profile', description: 'Help customers find you.', buttonText: 'Connect now', onClick: fn() },
      { id: 'publish', title: 'Increase exposure', description: 'Publish your profile in online directories.', buttonText: 'Publish now', onClick: fn() },
    ],
  },
} satisfies Meta<typeof DashboardStepperCard>;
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
    await expect(canvas.getByText('Connect your business profile')).toBeVisible();
    await userEvent.click(canvas.getByTestId('stepper-card-step-publish'));
    await expect(canvas.getByText('Increase exposure')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Publish now' }));
    await expect(args.steps[1].onClick).toHaveBeenCalled();
  },
};
export const DesignLanguage: Story = { ...Classic, beforeEach: look(true), globals: { theme: 'dark' } };
