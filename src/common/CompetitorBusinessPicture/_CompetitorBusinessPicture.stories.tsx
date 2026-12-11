import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { CompetitorBusinessPicture } from './CompetitorBusinessPicture';

const meta = {
  title: 'Components/CompetitorBusinessPicture',
  component: CompetitorBusinessPicture,
  args: { name: 'Market Cafe', categoryName: 'Coffee shop' },
  render: (args) => (
    <div style={{ width: 240 }} data-testid="picture-frame">
      <CompetitorBusinessPicture {...args} />
    </div>
  ),
} satisfies Meta<typeof CompetitorBusinessPicture>;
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
    const canvas = within(canvasElement);
    const picture = canvas.getByTestId('picture-frame').firstElementChild!;
    await expect(picture.getBoundingClientRect().height).toBe(135);
    await expect(canvas.getByText('MC')).toBeVisible();
    await expect(canvas.getByText('Market Cafe')).toBeVisible();
  },
};

export const DesignLanguage: Story = { ...Classic, beforeEach: look(true), globals: { theme: 'dark' } };
