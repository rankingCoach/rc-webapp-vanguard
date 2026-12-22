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

/** The empty attribute keeps the classic box; the borderless strip is the default look's only. */
export const DesignLanguageKeepsTheClassicBox: Story = {
  beforeEach: look(true),
  play: async ({ canvasElement }) => {
    const { body } = document;
    const box = canvasElement.querySelector<HTMLElement>('[data-testid="info-box-content"]')!;
    const read = () => {
      const css = getComputedStyle(box);
      return Object.fromEntries(
        [...css].filter((name) => !name.startsWith('--')).map((name) => [name, css.getPropertyValue(name)]),
      );
    };
    const designLanguage = read();
    body.removeAttribute('data-design-language');
    await expect(designLanguage).toEqual(read());
    await expect(box).toHaveStyle({ borderTopWidth: '1px', boxShadow: 'none', backdropFilter: 'none' });
    await expect(getComputedStyle(box).borderTopColor).not.toBe('rgba(0, 0, 0, 0)');

    body.setAttribute('data-design-language', 'default');
    await expect(getComputedStyle(box).borderTopColor).toBe('rgba(0, 0, 0, 0)');
  },
};
