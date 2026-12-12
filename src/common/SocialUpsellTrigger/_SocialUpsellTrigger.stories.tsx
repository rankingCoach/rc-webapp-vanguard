import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { SocialUpsellTrigger } from './SocialUpsellTrigger';

const meta = {
  title: 'Components/SocialUpsellTrigger',
  component: SocialUpsellTrigger,
  args: {
    title: 'Manage your posts', description: 'Schedule social updates.', ctaText: 'See options',
    eligible: true, onUpgrade: fn(),
  },
} satisfies Meta<typeof SocialUpsellTrigger>;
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
    const button = within(canvasElement).getByRole('button', { name: 'See options' });
    await expect(button).toBeVisible();
    await userEvent.click(button);
    await expect(args.onUpgrade).toHaveBeenCalled();
  },
};
export const DesignLanguage: Story = {
  ...Classic, args: { roundedCta: true }, beforeEach: look(true), globals: { theme: 'dark' },
};
