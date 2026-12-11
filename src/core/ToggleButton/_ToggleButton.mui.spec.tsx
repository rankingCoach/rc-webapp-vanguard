import userEvent from '@testing-library/user-event';
import { ToggleButton } from '@vanguard/ToggleButton/ToggleButton';
import React, { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { fireEvent, render, screen } from '../../../test-utils/test-utils';

/**
 * MUI contract for ToggleButton (wraps MUI v5 `ToggleButton` / `ButtonBase` in a Vanguard container).
 * Pins the ButtonBase semantics that change in v9 (keyboard activation of non-native elements, handlers on
 * disabled non-native elements). No Vanguard production code depends on MuiToggleButton/TouchRipple classes, so
 * the tests assert role/aria/attributes and computed styles instead.
 */
describe('ToggleButton (MUI ToggleButton/ButtonBase contract)', () => {
  describe('render', () => {
    it('renders a native <button type="button"> with the value attribute and aria-pressed=false', () => {
      render(<ToggleButton value="bold">{'Bold'}</ToggleButton>);

      const button = screen.getByRole('button', { name: 'Bold' });
      expect(button.tagName).toBe('BUTTON');
      expect(button.getAttribute('type')).toBe('button');
      expect(button.getAttribute('value')).toBe('bold');
      expect(button.getAttribute('aria-pressed')).toBe('false');
    });

    it('reflects pressed as aria-pressed=true and the selected fill', () => {
      render(
        <>
          <ToggleButton value="bold">{'Off'}</ToggleButton>
          <ToggleButton value="bold" pressed>
            {'On'}
          </ToggleButton>
        </>,
      );

      expect(screen.getByRole('button', { name: 'On', pressed: true })).toBeTruthy();
      expect(getComputedStyle(screen.getByRole('button', { name: 'Off' })).backgroundColor).toBe('rgba(0, 0, 0, 0)');
      expect(getComputedStyle(screen.getByRole('button', { name: 'On' })).backgroundColor).toBe('rgba(0, 0, 0, 0.08)');
    });

    it('puts testId on the Vanguard container, not on the button', () => {
      render(
        <ToggleButton value="bold" testId="tb">
          {'Bold'}
        </ToggleButton>,
      );

      const container = screen.getByTestId('tb');
      expect(container.classList.contains('ToggleButton-container')).toBe(true);
      expect(container.firstElementChild).toBe(screen.getByRole('button'));
    });

    it('forwards className and data-* props to the MUI button', () => {
      render(
        <ToggleButton value="bold" className="consumer" data-qa="qa-bold">
          {'Bold'}
        </ToggleButton>,
      );

      const button = screen.getByRole('button');
      expect(button.classList.contains('consumer')).toBe(true);
      expect(button.getAttribute('data-qa')).toBe('qa-bold');
    });

    it('size, color and fullWidth change the painted button (padding, selected colour, width)', () => {
      render(
        <>
          <ToggleButton value="a">{'Medium'}</ToggleButton>
          <ToggleButton value="b" size="small" color="primary" pressed fullWidth>
            {'Small'}
          </ToggleButton>
        </>,
      );

      const medium = getComputedStyle(screen.getByRole('button', { name: 'Medium' }));
      const small = getComputedStyle(screen.getByRole('button', { name: 'Small' }));
      expect(medium.padding).toBe('11px');
      expect(small.padding).toBe('7px');
      expect(small.width).toBe('100%');
      expect(medium.width).toBe('');
      expect(small.color).toBe('rgb(25, 118, 210)');
    });

    it('forwards ref to the underlying <button> (React 19 ref-as-prop)', () => {
      const ref = createRef<HTMLButtonElement>();
      render(
        <ToggleButton value="bold" ref={ref}>
          {'Bold'}
        </ToggleButton>,
      );

      expect(ref.current).toBe(screen.getByRole('button'));
    });
  });

  describe('mouse activation', () => {
    it('calls onPressedChange with the next state and onClick with (MouseEvent, value) and bubbles the click to ancestors', async () => {
      const user = userEvent.setup();
      const onPressedChange = vi.fn();
      const onClick = vi.fn();
      const onAncestorClick = vi.fn();
      render(
        <div onClick={onAncestorClick}>
          <ToggleButton value="bold" onPressedChange={onPressedChange} onClick={onClick}>
            {'Bold'}
          </ToggleButton>
        </div>,
      );

      await user.click(screen.getByRole('button'));

      expect(onClick).toHaveBeenCalledTimes(1);
      expect(onClick.mock.calls[0][1]).toBe('bold');
      expect(onClick.mock.calls[0][0].type).toBe('click');
      expect(onPressedChange).toHaveBeenCalledTimes(1);
      expect(onPressedChange.mock.calls[0][1].event.type).toBe('click');
      expect(onPressedChange.mock.calls[0][0]).toBe(true);
      expect(onAncestorClick).toHaveBeenCalledTimes(1);
    });

    it('skips onPressedChange when onClick calls preventDefault', async () => {
      const user = userEvent.setup();
      const onPressedChange = vi.fn();
      render(
        <ToggleButton value="bold" onPressedChange={onPressedChange} onClick={(e) => e.preventDefault()}>
          {'Bold'}
        </ToggleButton>,
      );

      await user.click(screen.getByRole('button'));

      expect(onPressedChange).not.toHaveBeenCalled();
    });

    it('does not toggle selected by itself (selection is controlled by the consumer)', async () => {
      const user = userEvent.setup();
      render(<ToggleButton value="bold">{'Bold'}</ToggleButton>);

      await user.click(screen.getByRole('button'));

      expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('false');
    });
  });

  describe('keyboard activation (native <button>)', () => {
    it.each([['{Enter}'], [' ']])('%s fires onPressedChange with a click event that bubbles', async (key) => {
      const user = userEvent.setup();
      const onPressedChange = vi.fn();
      const onAncestorClick = vi.fn();
      render(
        <div onClick={onAncestorClick}>
          <ToggleButton value="bold" onPressedChange={onPressedChange}>
            {'Bold'}
          </ToggleButton>
        </div>,
      );

      screen.getByRole('button').focus();
      await user.keyboard(key);

      expect(onPressedChange).toHaveBeenCalledTimes(1);
      expect(onPressedChange.mock.calls[0][1].event.type).toBe('click');
      expect(onAncestorClick).toHaveBeenCalledTimes(1);
    });
  });

  describe('keyboard activation (non-native component="div")', () => {
    // MUI v9: ButtonBase dispatches a real click for Enter/Space on non-native elements, so onPressedChange receives a
    // MouseEvent and the click bubbles. In v5 MUI calls the handler directly with the keyboard event.
    it("[v5-quirk] Enter calls onPressedChange with a bubbling click event (v9)", async () => {
      // Baseline characterization: not a promised contract.
      const user = userEvent.setup();
      const onPressedChange = vi.fn();
      const onAncestorClick = vi.fn();
      render(
        <div onClick={onAncestorClick}>
          <ToggleButton value="bold" component="div" onPressedChange={onPressedChange}>
            {'Bold'}
          </ToggleButton>
        </div>,
      );

      const button = screen.getByRole('button');
      expect(button.tagName).toBe('DIV');
      expect(button.getAttribute('tabindex')).toBe('0');
      button.focus();
      await user.keyboard('{Enter}');

      expect(onPressedChange).toHaveBeenCalledTimes(1);
      expect(onPressedChange.mock.calls[0][1].event.type).toBe('click');
      expect(onPressedChange.mock.calls[0][0]).toBe(true);
      expect(onAncestorClick).toHaveBeenCalledTimes(1);
    });

    it("[v5-quirk] Space calls onPressedChange with a bubbling click event (v9)", async () => {
      // Baseline characterization: not a promised contract.
      const user = userEvent.setup();
      const onPressedChange = vi.fn();
      const onAncestorClick = vi.fn();
      render(
        <div onClick={onAncestorClick}>
          <ToggleButton value="bold" component="div" onPressedChange={onPressedChange}>
            {'Bold'}
          </ToggleButton>
        </div>,
      );

      screen.getByRole('button').focus();
      await user.keyboard(' ');

      expect(onPressedChange).toHaveBeenCalledTimes(1);
      expect(onPressedChange.mock.calls[0][1].event.type).toBe('click');
      expect(onAncestorClick).toHaveBeenCalledTimes(1);
    });
  });

  describe('disabled', () => {
    it('native button: disabled attribute, tabindex -1, click-through, no onPressedChange on click', () => {
      const onPressedChange = vi.fn();
      render(
        <ToggleButton value="bold" disabled onPressedChange={onPressedChange}>
          {'Bold'}
        </ToggleButton>,
      );

      const button = screen.getByRole('button') as HTMLButtonElement;
      expect(button.disabled).toBe(true);
      expect(button.getAttribute('tabindex')).toBe('-1');
      // MUI sets pointer-events: none on disabled ButtonBase
      expect(getComputedStyle(button).pointerEvents).toBe('none');
      // A dispatched click on a disabled native <button> is dropped by the browser/jsdom
      fireEvent.click(button);
      expect(onPressedChange).not.toHaveBeenCalled();
    });

    it('non-native element: aria-disabled and tabindex -1', () => {
      render(
        <ToggleButton value="bold" component="div" disabled>
          {'Bold'}
        </ToggleButton>,
      );

      const button = screen.getByRole('button');
      expect(button.getAttribute('aria-disabled')).toBe('true');
      expect(button.getAttribute('tabindex')).toBe('-1');
    });

    // S4a accepted the MUI7.3.11 !disabled Space guard (see the prior AST approval).
    // MUI9 useButtonBase suppresses click and keyboard handlers on disabled non-native elements.
    // Restore the original [bug-lock] provenance as well as pinning the approved v9 fix.
    it("[bug-lock] disabled non-native elements ignore click, Enter and Space (v9)", () => {
      // Baseline characterization: not a promised contract.
      const onPressedChange = vi.fn();
      render(
        <ToggleButton value="bold" component="div" disabled onPressedChange={onPressedChange}>
          {'Bold'}
        </ToggleButton>,
      );

      const button = screen.getByRole('button');
      fireEvent.click(button);
      expect(onPressedChange).not.toHaveBeenCalled();

      fireEvent.keyDown(button, { key: 'Enter' });
      expect(onPressedChange).not.toHaveBeenCalled();

      fireEvent.keyDown(button, { key: ' ' });
      fireEvent.keyUp(button, { key: ' ' });
      expect(onPressedChange).not.toHaveBeenCalled();
    });
  });

  describe('ripple', () => {
    // Vanguard does not depend on the MUI TouchRipple DOM; only the observable outcome (clicks land) is pinned.
    it('a ripple does not swallow the click', async () => {
      const user = userEvent.setup();
      const onPressedChange = vi.fn();
      render(
        <ToggleButton value="bold" onPressedChange={onPressedChange}>
          {'Bold'}
        </ToggleButton>,
      );

      await user.click(screen.getByRole('button'));
      await user.click(screen.getByRole('button'));

      expect(onPressedChange).toHaveBeenCalledTimes(2);
    });

    it('disableRipple keeps the button clickable', async () => {
      const user = userEvent.setup();
      const onPressedChange = vi.fn();
      render(
        <ToggleButton value="bold" disableRipple onPressedChange={onPressedChange}>
          {'Bold'}
        </ToggleButton>,
      );

      await user.click(screen.getByRole('button'));

      expect(onPressedChange).toHaveBeenCalledTimes(1);
    });
  });
});
