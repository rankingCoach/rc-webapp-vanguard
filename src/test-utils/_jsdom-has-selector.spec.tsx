import { render, screen } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import { Input } from '@vanguard/Input/Input';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

/**
 * jsdom's nwsapi throws on InputBase.scss's `a:has(.vanguard-input-helper-link-button)` while user-event's pointer-events
 * check computes styles of an Input's <input>. The spec project drops `:has()` selectors from the sheets jsdom loads
 * (vitest.config.ts), so clicking an Input needs no `pointerEventsCheck: 0`.
 */
describe('jsdom and :has() rules', () => {
  it('clicks a Vanguard Input with the default pointer-events check', async () => {
    const onFocus = vi.fn();
    render(
      <div>
        {/* A numeric id is what sends nwsapi's `:has()` resolver into the rejected re-query. */}
        <Input testId="digit-0" id="0" label="" value="1" onValueChange={() => {}} />
        <Input testId="digit-1" id="1" label="" value="2" onValueChange={() => {}} onFocus={onFocus} />
      </div>,
    );
    const input = screen.getByTestId('digit-1').getElementsByTagName('input')[0];
    await userEvent.setup().click(input);
    expect(input).toHaveFocus();
    expect(onFocus).toHaveBeenCalled();
  });
});
