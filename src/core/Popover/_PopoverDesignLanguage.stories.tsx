import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Popover } from './Popover';

const meta = { title: 'Vanguard/Popover/Design Language', component: Popover } satisfies Meta<typeof Popover>;
export default meta;
type Story = StoryObj<typeof Popover>;

export const CardGround: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => (
    <div style={{ padding: 80 }}>
      <Popover message="Account information">
        <button>Information</button>
      </Popover>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.hover(within(canvasElement).getByRole('button', { name: 'Information' }));
    const tooltip = await within(document.body).findByRole('tooltip');
    await expect(getComputedStyle(tooltip).getPropertyValue('--dl-control-shadow').trim()).toBe('none');
  },
};
