import { expect, userEvent, waitFor } from 'storybook/test';
import type { Story } from './_Drawer.default';

export const CloseFocus: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  args: { open: true, showCloseButton: true, variant: 'persistent', children: 'Drawer content' },
  play: async ({ canvasElement }) => {
    const close = await waitFor(() => {
      const button = canvasElement.querySelector<HTMLButtonElement>('[data-slot="drawer-paper"] button');
      expect(button).not.toBeNull();
      return button!;
    });

    await userEvent.tab();
    await expect(close).toHaveFocus();
    const focusStyle = getComputedStyle(close);
    await expect(focusStyle.outlineStyle).toBe('solid');
    await expect(focusStyle.outlineWidth).toBe('2px');
    await expect(focusStyle.boxShadow).not.toBe('none');
  },
};
