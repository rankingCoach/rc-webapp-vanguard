import { expect, fn, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';

import type { ChangeDetails } from '../../../primitives/core/change-details';
import type { Story } from './_CheckBox.default';

const onCheckedChange = fn((_checked: boolean, details: ChangeDetails<'press'>) => {
  if (details.source === 'keyboard') details.cancel();
});

export const CheckedChange: Story = {
  args: { label: 'Allow reminders', defaultChecked: true, onCheckedChange },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('checkbox');
    input.focus();

    await userEvent.keyboard(' ');
    await expect(args.onCheckedChange).toHaveBeenCalledTimes(1);
    await expect(args.onCheckedChange).toHaveBeenCalledWith(
      false,
      expect.objectContaining({ reason: 'press', source: 'keyboard', canceled: true }),
    );
    await expect(onCheckedChange.mock.calls[0][1].event instanceof MouseEvent).toBe(true);
    await expect(input).toBeChecked();

    await userEvent.click(canvas.getByText('Allow reminders'));
    await expect(args.onCheckedChange).toHaveBeenCalledTimes(2);
    await expect(args.onCheckedChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'press', source: 'mouse', canceled: false }),
    );
    await expect(onCheckedChange.mock.calls[1][1].event?.target).toBe(input);
    await expect(input).not.toBeChecked();
  },
};
