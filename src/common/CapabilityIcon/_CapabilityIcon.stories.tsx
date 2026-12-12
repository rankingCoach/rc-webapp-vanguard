import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { CapabilityIcon } from './CapabilityIcon';

const meta = {
  title: 'Components/CapabilityIcon',
  component: CapabilityIcon,
  args: {
    capability: 'FILES',
    mark: <svg viewBox="0 0 12 12"><circle cx="6" cy="6" r="5" fill="currentColor" /></svg>,
  },
} satisfies Meta<typeof CapabilityIcon>;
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

const play: NonNullable<Story['play']> = async ({ canvasElement, args }) => {
  const box = within(canvasElement).getByTestId('capability-icon-files');
  await expect(box).toBeVisible();
  await expect(box.querySelector('svg')?.getBoundingClientRect().width).toBe(args.size ?? 12);
};
export const Classic: Story = { beforeEach: look(false), play };
export const DesignLanguage: Story = { beforeEach: look(true), globals: { theme: 'dark' }, args: { size: 20 }, play };
