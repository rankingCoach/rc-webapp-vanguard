import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { PlacePermissionSelect, type PlacePermissionSelectProps } from './PlacePermissionSelect';

const meta = {
  title: 'Vanguard/Common/PlacePermissionSelect',
  component: PlacePermissionSelect,
  args: {
    label: 'ADO may do here',
    valueLabel: 'Write, asking first',
    open: false,
    onOpenChange: () => undefined,
    testId: 'place-9-level',
  },
} satisfies Meta<typeof PlacePermissionSelect>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rest: Story = {
  play: async ({ args, canvasElement }) => {
    const trigger = within(canvasElement).getByRole('button', { name: args.label, expanded: false });
    await expect(trigger).toHaveAccessibleDescription(args.valueLabel);
  },
};

export const Saving: Story = {
  args: { status: 'saving' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button')).toHaveAttribute('aria-busy', 'true');
    await expect(canvas.getByTestId('place-9-level-saving')).toBeInTheDocument();
  },
};

export const Saved: Story = {
  args: { status: 'saved' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTestId('place-9-level-saved')).toBeInTheDocument();
  },
};

export const Disabled: Story = {
  args: { isDisabled: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button')).toBeDisabled();
  },
};

const ControlledTrigger = (args: PlacePermissionSelectProps) => {
  const [open, setOpen] = useState(false);
  return <PlacePermissionSelect {...args} open={open} onOpenChange={setOpen} />;
};

export const DarkDialogTrigger: Story = {
  args: { popup: 'dialog' },
  globals: { theme: 'dark' },
  beforeEach: () => {
    const body = document.body;
    const previous = body.getAttribute('data-design-language');
    body.setAttribute('data-design-language', '');
    return () => {
      if (previous === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previous);
    };
  },
  render: (args) => <ControlledTrigger {...args} />,
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole('button', { name: 'ADO may do here' });
    await waitFor(() => expect(getComputedStyle(trigger).backgroundColor).toBe('rgb(24, 33, 47)'));
    await expect(getComputedStyle(trigger).color).toBe('rgb(246, 249, 252)');
    await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    trigger.focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(trigger);
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  },
};

export const ResellerRadius: Story = {
  play: async ({ canvasElement, args }) => {
    const trigger = within(canvasElement).getByRole('button', { name: args.label });
    const attribute = 'data-design-language';
    const body = document.body;
    const previous = body.getAttribute(attribute);

    trigger.style.setProperty('--buttons-border-radius', '60px');
    trigger.style.setProperty('--vgk-role-ctl-radius', '6px');

    try {
      body.removeAttribute(attribute);
      await expect(getComputedStyle(trigger).borderTopLeftRadius).toBe('6px');

      body.setAttribute(attribute, '');
      await expect(getComputedStyle(trigger).borderTopLeftRadius).toBe('60px');

      trigger.style.setProperty('--buttons-border-radius', 'initial');
      await expect(getComputedStyle(trigger).borderTopLeftRadius).toBe('6px');
    } finally {
      if (previous === null) body.removeAttribute(attribute);
      else body.setAttribute(attribute, previous);
      trigger.style.removeProperty('--buttons-border-radius');
      trigger.style.removeProperty('--vgk-role-ctl-radius');
    }
  },
};
