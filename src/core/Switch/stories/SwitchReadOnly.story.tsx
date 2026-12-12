import React from 'react';
import { expect, fn, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';

import { Switch } from '../Switch';
import type { SwitchStory } from './_Switch.default';

const onParentClick = fn<(defaultPrevented: boolean) => void>();

export const SwitchReadOnly: SwitchStory = {
  args: { children: 'Read-only switch', checked: true, readOnly: true, onCheckedChange: fn() },
  render: (args) => (
    <div onClick={(event) => onParentClick(event.defaultPrevented)}>
      <Switch {...args} />
    </div>
  ),
  play: async ({ canvasElement, args }) => {
    onParentClick.mockClear();
    const input = within(canvasElement).getByRole('checkbox');
    input.focus();

    await userEvent.keyboard(' ');

    await expect(onParentClick).toHaveBeenCalledTimes(1);
    await expect(onParentClick).toHaveBeenCalledWith(true);
    await expect(args.onCheckedChange).not.toHaveBeenCalled();
    await expect(input).toBeChecked();
  },
};
