import type { Meta, StoryObj } from '@storybook/react-vite';
import { ButtonTypes } from '@vanguard/Button/Button';
import { expect, fn, userEvent, within } from 'storybook/test';
import { PublishingBoardCTA } from './PublishingBoardCTA';

const meta = {
  title: 'Components/PublishingBoardCTA',
  component: PublishingBoardCTA,
  args: { type: ButtonTypes.primary, children: 'Connect', onClick: fn(), onSyncSettings: fn() },
} satisfies Meta<typeof PublishingBoardCTA>;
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
    await userEvent.click(canvas.getByRole('button', { name: 'Connect' }));
    await expect(args.onClick).toHaveBeenCalled();
    await userEvent.click(canvas.getByRole('button', { name: 'Sync settings' }));
    await expect(args.onSyncSettings).toHaveBeenCalled();
  },
};
export const DesignLanguage: Story = {
  ...Classic, args: { inCard: true }, beforeEach: look(true), globals: { theme: 'dark' },
};
