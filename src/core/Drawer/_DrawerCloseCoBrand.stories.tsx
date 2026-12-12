import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { Drawer } from './Drawer';

const meta = {
  title: 'Vanguard/Drawer close theme',
  component: Drawer,
} satisfies Meta<typeof Drawer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ResellerFill: Story = {
  beforeEach: () => {
    const { body } = document;
    body.setAttribute('data-design-language', '');
    const colors = {
      '--button-muted-background-color': '#b90000',
      '--button-muted-hover-background-color': '#078b27',
      '--vgk-drawer-close-fill': '#1144cc',
      '--vgk-drawer-close-hover-fill': '#1155ee',
    };
    const previous = Object.entries(colors).map(([name, value]) => {
      const current = [name, body.style.getPropertyValue(name), body.style.getPropertyPriority(name)] as const;
      body.style.setProperty(name, value);
      return current;
    });
    return () => {
      body.removeAttribute('data-design-language');
      for (const [name, value, priority] of previous) {
        if (value) body.style.setProperty(name, value, priority);
        else body.style.removeProperty(name);
      }
    };
  },
  args: { open: true, showCloseButton: true, variant: 'persistent', children: 'Drawer content' },
  play: async ({ canvasElement }) => {
    const close = await waitFor(() => {
      const button = canvasElement.querySelector<HTMLButtonElement>('[data-slot="drawer-paper"] button');
      expect(button).not.toBeNull();
      return button!;
    });

    await expect(close).toHaveStyle({ backgroundColor: '#b90000' });
    await userEvent.hover(close);
    await waitFor(() => expect(close).toHaveStyle({ backgroundColor: '#078b27' }));
  },
};
