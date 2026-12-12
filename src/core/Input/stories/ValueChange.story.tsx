import { expect, fn, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';

import type { NonCancelableChangeDetails } from '../../../primitives/core/change-details';
import type { Story } from './_Input.default';

const onValueChange = fn<(_value: string, _details: NonCancelableChangeDetails<'input-change' | 'imperative'>) => void>();

export const ValueChange: Story = {
  args: { label: 'Quantity', type: 'number', defaultValue: 1, onValueChange },
  play: async ({ canvasElement, args }) => {
    const input = within(canvasElement).getByRole('spinbutton');
    input.focus();
    await userEvent.keyboard('{ArrowUp}');

    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await expect(args.onValueChange).toHaveBeenCalledWith(
      '2',
      expect.objectContaining({ reason: 'input-change', source: 'keyboard' }),
    );
    await expect(onValueChange.mock.calls[0][1].event instanceof Event).toBe(true);
    await expect(input).toHaveValue(2);
  },
};
