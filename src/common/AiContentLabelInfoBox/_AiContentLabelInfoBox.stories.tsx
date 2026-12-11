import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { AiContentLabelInfoBox } from './AiContentLabelInfoBox';

const meta = {
  title: 'Components/AiContentLabelInfoBox',
  component: AiContentLabelInfoBox,
  args: { required: true, onReadMore: fn() },
} satisfies Meta<typeof AiContentLabelInfoBox>;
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
    const link = within(canvasElement).getByText('Read more');
    await expect(link).toBeVisible();
    await userEvent.click(link);
    await expect(args.onReadMore).toHaveBeenCalled();
  },
};
export const DesignLanguage: Story = { ...Classic, beforeEach: look(true), globals: { theme: 'dark' } };
