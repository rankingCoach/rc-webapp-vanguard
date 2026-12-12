import { expect, fn, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';

import { type ChangeDetails } from '../../../primitives/core/change-details';
import { type SwitchStory } from './_Switch.default';

const onCheckedChange = fn((_checked: boolean, details: ChangeDetails<'press'>) => {
  if (details.source === 'keyboard') details.cancel();
});

export const SwitchCheckedChange: SwitchStory = {
  args: {
    children: 'Allow notifications',
    onCheckedChange,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('checkbox');
    input.focus();

    await userEvent.keyboard(' ');
    await expect(args.onCheckedChange).toHaveBeenCalledTimes(1);
    await expect(args.onCheckedChange).toHaveBeenCalledWith(
      true,
      expect.objectContaining({ reason: 'press', source: 'keyboard', canceled: true }),
    );
    await expect(onCheckedChange.mock.calls[0][1].event instanceof MouseEvent).toBe(true);
    await expect(input).not.toBeChecked();

    await userEvent.click(canvas.getByText('Allow notifications'));
    await expect(args.onCheckedChange).toHaveBeenCalledTimes(2);
    await expect(args.onCheckedChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'press', source: 'mouse', canceled: false }),
    );
    await expect(onCheckedChange.mock.calls[1][1].event instanceof MouseEvent).toBe(true);
    await expect(input).toBeChecked();
  },
};
