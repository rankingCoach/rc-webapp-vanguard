import { expect, fn, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';

import type { NonCancelableChangeDetails } from '../../../primitives/core/change-details';
import type { Story } from './_Textarea.default';

const onValueChange = fn<(_value: string, _details: NonCancelableChangeDetails<'input-change' | 'imperative'>) => void>();

export const ValueChange: Story = {
  args: { label: 'Description', defaultValue: 'First line', allowBreakLines: true, onValueChange },
  play: async ({ canvasElement, args }) => {
    const input = within(canvasElement).getByLabelText<HTMLTextAreaElement>(/^Description/);
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
    await userEvent.keyboard('{Enter}');

    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await expect(args.onValueChange).toHaveBeenCalledWith(
      'First line\n',
      expect.objectContaining({ reason: 'input-change', source: 'keyboard' }),
    );
    await expect(onValueChange.mock.calls[0][1].event instanceof Event).toBe(true);
    await expect(input.value).toBe('First line\n');
  },
};
