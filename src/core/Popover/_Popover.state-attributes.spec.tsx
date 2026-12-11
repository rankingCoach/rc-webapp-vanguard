import React from 'react';
import { expect, test } from 'vitest';
import { fireEvent, render, screen, waitFor } from '../../../test-utils/test-utils';
import { Popover } from './Popover';

/**
 * UI SDK state attribute (arch stream gap 2, review row 6): the popover trigger part carries data-open while the
 * popover is open (present-or-absent). Additive: the trigger span and its children are unchanged.
 */
test('popover-trigger: data-open while open, absent once closed', async () => {
  render(
    <Popover message="Content">
      <button>trigger</button>
    </Popover>,
  );
  const trigger = screen.getByRole('button', { name: 'trigger' });
  const part = trigger.closest('[data-slot="popover-trigger"]') as HTMLElement;
  expect(part.hasAttribute('data-open')).toBe(false);
  fireEvent.mouseOver(trigger);
  await screen.findByRole('tooltip');
  expect(part.getAttribute('data-open')).toBe('');
  fireEvent.mouseLeave(part);
  await waitFor(() => expect(part.hasAttribute('data-open')).toBe(false));
});
