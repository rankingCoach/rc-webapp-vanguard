import { Slide, SlideProps } from '@mui/material';
import { Snackbar } from '@vanguard/Snackbar/Snackbar';
import React, { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, beforeAll } from 'vitest';

import { act, fireEvent, render, screen } from '../../../test-utils/test-utils';
import { preloadMuiFallbacks } from '../_internal/lazy-fallback';
import { resetIgnoredMuiPropWarnings } from '../_internal/warn-ignored-mui-props';

// Renders MUI fallback routes on purpose (plan §36.5 allow-list): load them before the cases run.
beforeAll(() => preloadMuiFallbacks());

const LintSlideLeft270 = (props: SlideProps) => <Slide {...props} direction="left" />;


/**
 * MUI contract for Snackbar (thin wrapper over MUI v5 `Snackbar`, props spread through).
 * v9 removes `TransitionComponent` / `TransitionProps` / `ContentProps` / `ClickAwayListenerProps`
 * (-> `slots` / `slotProps`); the tests that pass them are expected to go red at v9.
 * Real-browser position/slide is pinned in `src/core/SnackbarRoot/_SnackbarRootMuiContract.stories.tsx`.
 */

// The MUI Snackbar root is located through Vanguard's own wrapper (`ComponentContainer className="Snackbar-container"`
// in Snackbar.tsx), not through MUI's `.MuiSnackbar-root` class, which no Vanguard production code depends on.
const getRoot = () => document.querySelector('.Snackbar-container > *') as HTMLElement | null;

/** MUI's ClickAwayListener arms itself one macrotask after mount */
const armClickAway = () => act(() => vi.advanceTimersByTime(1));

describe('Snackbar (MUI Snackbar contract)', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    vi.useFakeTimers();
    resetIgnoredMuiPropWarnings();
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    warn.mockRestore();
  });

  /** MUI out (2026-11-29): replaced MUI-route cases assert that the MUI-only prop is ignored with one dev warning. */
  const warnedOnce = (prop: string) =>
    expect(warn.mock.calls.filter(([m]) => new RegExp(`^Vanguard Snackbar: ignored MUI-only prop\\(s\\) (.*, )?${prop}(,|\\.)`).test(String(m)))).toHaveLength(1);

  describe('render', () => {
    it('renders nothing from MUI while closed, only the Vanguard container', () => {
      const { container } = render(<Snackbar open={false} message="Hello" />);

      expect(getRoot()).toBeNull();
      const wrapper = container.firstElementChild as HTMLElement;
      expect(wrapper.className).toBe('Snackbar-container');
      expect(wrapper.children).toHaveLength(0);
    });

    it('renders inline (no portal) inside the Vanguard container when open', () => {
      const { container } = render(<Snackbar open message="Hello" />);

      const root = getRoot();
      expect(root).not.toBeNull();
      expect(root!.parentElement).toBe(container.firstElementChild);
    });

    it('message renders a role=alert content with the message text and the action', () => {
      render(<Snackbar open message="Saved" action={<button>{'Undo'}</button>} />);

      const alert = screen.getByRole('alert');
      expect(alert.textContent).toBe('SavedUndo');
      expect(alert.contains(screen.getByRole('button', { name: 'Undo' }))).toBe(true);
      expect(alert.parentElement).toBe(getRoot());
    });

    it('children replace SnackbarContent (no role=alert added by MUI)', () => {
      render(
        <Snackbar open>
          <div data-testid="custom">{'Custom'}</div>
        </Snackbar>,
      );

      expect(screen.getByTestId('custom').parentElement).toBe(getRoot());
      expect(screen.queryByRole('alert')).toBeNull();
    });

    // jsdom evaluates MUI's base (xs) rules: fixed, 8px from the anchored edge, justified to the anchored side.
    // The >= sm 24px geometry is pinned in the real browser (_SnackbarRootMuiContract.stories.tsx).
    it.each([
      [undefined, { top: '', bottom: '8px', justifyContent: 'flex-start' }],
      [
        { vertical: 'top', horizontal: 'right' },
        { top: '8px', bottom: '', justifyContent: 'flex-end' },
      ],
      [
        { vertical: 'top', horizontal: 'center' },
        { top: '8px', bottom: '', justifyContent: 'center' },
      ],
      [
        { vertical: 'bottom', horizontal: 'right' },
        { top: '', bottom: '8px', justifyContent: 'flex-end' },
      ],
    ] as const)('anchorOrigin %j positions the fixed root at %j (default bottom/left)', (anchorOrigin, expected) => {
      render(<Snackbar open message="Hi" anchorOrigin={anchorOrigin} />);

      const style = getComputedStyle(getRoot()!);
      expect(style.position).toBe('fixed');
      expect({ top: style.top, bottom: style.bottom, justifyContent: style.justifyContent }).toEqual(expected);
    });

    it('forwards className, data-* props and ref to the MUI root', () => {
      const ref = createRef<HTMLDivElement>();
      render(<Snackbar open message="Hi" className="consumer" data-testid="snack" ref={ref} />);

      const root = screen.getByTestId('snack');
      expect(root).toBe(getRoot());
      expect(root.classList.contains('consumer')).toBe(true);
      expect(ref.current).toBe(root);
    });

    it('[MUI out] ContentProps is ignored with a dev warning (0 real uses; was: reaches the SnackbarContent)', () => {
      render(<Snackbar open message="Hi" ContentProps={{ className: 'content-x', 'aria-describedby': 'msg' }} />);

      const alert = screen.getByRole('alert');
      expect(alert.classList.contains('content-x')).toBe(false);
      expect(alert.getAttribute('aria-describedby')).toBeNull();
      warnedOnce('ContentProps');
    });
  });

  describe('onOpenChange reasons', () => {
    it('reports the native Escape and outside touch and leaves visibility controlled', () => {
      const onOpenChange = vi.fn();
      const props = { onOpenChange };
      const view = render(
        <>
          <button type="button">Outside</button>
          <Snackbar {...props} open message="Saved" />
        </>,
      );
      armClickAway();
      const escape = new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' });
      const touch = new TouchEvent('touchend', { bubbles: true });

      fireEvent(document, escape);
      fireEvent(screen.getByText('Outside'), touch);

      expect(onOpenChange.mock.calls).toEqual([
        [false, { reason: 'escape-key', source: 'keyboard', event: escape }],
        [false, { reason: 'outside-press', source: 'touch', event: touch }],
      ]);
      expect(screen.getByRole('alert')).toHaveTextContent('Saved');
      view.rerender(<Snackbar {...props} open={false} message="Saved" />);
      act(() => vi.advanceTimersByTime(500));
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it("autoHideDuration: emits a timeout close request after the duration", () => {
      const onOpenChange = vi.fn();
      render(<Snackbar open message="Hi" autoHideDuration={3000} onOpenChange={onOpenChange} />);

      act(() => vi.advanceTimersByTime(2999));
      expect(onOpenChange).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(1));

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange.mock.calls[0]).toEqual([false, { reason: 'timeout', source: 'programmatic', event: undefined }]);
    });

    it('autoHideDuration: no timeout without autoHideDuration', () => {
      const onOpenChange = vi.fn();
      render(<Snackbar open message="Hi" onOpenChange={onOpenChange} />);

      act(() => vi.advanceTimersByTime(60_000));

      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('autoHideDuration: hovering the snackbar pauses the timer, leaving resumes it (resumeHideDuration)', () => {
      const onOpenChange = vi.fn();
      render(<Snackbar open message="Hi" autoHideDuration={3000} resumeHideDuration={500} onOpenChange={onOpenChange} />);

      act(() => vi.advanceTimersByTime(2000));
      fireEvent.mouseEnter(getRoot()!);
      act(() => vi.advanceTimersByTime(5000));
      expect(onOpenChange).not.toHaveBeenCalled();

      fireEvent.mouseLeave(getRoot()!);
      act(() => vi.advanceTimersByTime(499));
      expect(onOpenChange).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(1));
      expect(onOpenChange.mock.calls[0]).toEqual([false, { reason: 'timeout', source: 'programmatic', event: undefined }]);
    });

    it('autoHideDuration: window blur pauses the timer, focus resumes it', () => {
      const onOpenChange = vi.fn();
      render(<Snackbar open message="Hi" autoHideDuration={1000} onOpenChange={onOpenChange} />);

      act(() => {
        window.dispatchEvent(new Event('blur'));
      });
      act(() => vi.advanceTimersByTime(5000));
      expect(onOpenChange).not.toHaveBeenCalled();

      act(() => {
        window.dispatchEvent(new Event('focus'));
      });
      act(() => vi.advanceTimersByTime(1000));
      expect(onOpenChange).toHaveBeenCalledTimes(1);
    });

    it("Escape on the document requests close with escape-key", () => {
      const onOpenChange = vi.fn();
      render(<Snackbar open message="Hi" onOpenChange={onOpenChange} />);

      fireEvent.keyDown(document, { key: 'Escape' });

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange.mock.calls[0]).toEqual([false, { reason: 'escape-key', source: 'keyboard', event: expect.any(KeyboardEvent) }]);
    });

    it("a click outside requests close with outside-press once the listener is armed", () => {
      const onOpenChange = vi.fn();
      render(
        <>
          <button>{'outside'}</button>
          <Snackbar open message="Hi" onOpenChange={onOpenChange} />
        </>,
      );
      armClickAway();

      fireEvent.click(screen.getByText('outside'));

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange.mock.calls[0][0]).toBe(false);
      expect(onOpenChange.mock.calls[0][1].event.type).toBe('click');
      expect(onOpenChange.mock.calls[0][1].reason).toBe('outside-press');
    });

    it('a click inside the snackbar is not a clickaway', () => {
      const onOpenChange = vi.fn();
      render(<Snackbar open message="Hi" onOpenChange={onOpenChange} />);
      armClickAway();

      fireEvent.click(screen.getByRole('alert'));

      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('[MUI out] ClickAwayListenerProps.mouseEvent is ignored with a dev warning; the built-in click trigger stays (was: changes the trigger)', () => {
      const onOpenChange = vi.fn();
      render(
        <>
          <button>{'outside'}</button>
          <Snackbar open message="Hi" onOpenChange={onOpenChange} ClickAwayListenerProps={{ mouseEvent: 'onMouseDown' }} />
        </>,
      );
      armClickAway();

      fireEvent.click(screen.getByText('outside'));
      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange.mock.calls[0][1].reason).toBe('outside-press');
      warnedOnce('ClickAwayListenerProps');
    });

    it('[MUI out] ClickAwayListenerProps.onClickAway is ignored with a dev warning; onOpenChange gets the clickaway (was: [v5-quirk] replaces the handler)', () => {
      const onOpenChange = vi.fn();
      const onClickAway = vi.fn();
      render(
        <>
          <button>{'outside'}</button>
          <Snackbar open message="Hi" onOpenChange={onOpenChange} ClickAwayListenerProps={{ onClickAway }} />
        </>,
      );
      armClickAway();

      fireEvent.click(screen.getByText('outside'));

      expect(onClickAway).not.toHaveBeenCalled();
      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange.mock.calls[0][1].reason).toBe('outside-press');
      warnedOnce('ClickAwayListenerProps');
    });

    it('a closed snackbar ignores Escape', () => {
      const onOpenChange = vi.fn();
      render(<Snackbar open={false} message="Hi" onOpenChange={onOpenChange} />);

      fireEvent.keyDown(document, { key: 'Escape' });

      expect(onOpenChange).not.toHaveBeenCalled();
    });
  });

  describe('transition', () => {
    it('default transition (Grow) settles untransformed, scales away on close and unmounts after exiting', () => {
      const { rerender } = render(<Snackbar open={false} message="Hi" />);

      rerender(<Snackbar open message="Hi" />);
      expect(getRoot()).not.toBeNull();
      act(() => vi.advanceTimersByTime(1000));
      expect(screen.getByRole('alert').style.transform).toBe('none');
      expect(screen.getByRole('alert').style.opacity).toBe('1');

      rerender(<Snackbar open={false} message="Hi" />);
      // still mounted while exiting, shrinking
      expect(getRoot()).not.toBeNull();
      expect(screen.getByRole('alert').style.transform).toMatch(/^scale\(/);
      act(() => vi.advanceTimersByTime(1000));
      expect(getRoot()).toBeNull();
    });

    it('[MUI out] TransitionProps is ignored with a dev warning; TransitionComponent still drives enter and exit (was: both drive a custom Slide)', () => {
      const SlideLeft = LintSlideLeft270;
      const onEntered = vi.fn();
      const onExited = vi.fn();
      const { rerender } = render(
        <Snackbar
          open={false}
          message="Hi"
          TransitionComponent={SlideLeft}
          TransitionProps={{ onEntered, onExited }}
        />,
      );

      rerender(
        <Snackbar open message="Hi" TransitionComponent={SlideLeft} TransitionProps={{ onEntered, onExited }} />,
      );
      const content = screen.getByRole('alert');
      // Slide is entering: transform none and a transform transition
      expect(content.style.transform).toBe('none');
      expect(content.style.transition).toContain('transform');
      act(() => vi.advanceTimersByTime(1000));

      rerender(
        <Snackbar
          open={false}
          message="Hi"
          TransitionComponent={SlideLeft}
          TransitionProps={{ onEntered, onExited }}
        />,
      );
      // Leaving: Slide writes a translateX() offset (the px value is NaN in jsdom, real value in the story)
      expect(screen.getByRole('alert').style.transform.startsWith('translateX(')).toBe(true);
      act(() => vi.advanceTimersByTime(1000));
      expect(getRoot()).toBeNull();
      expect(onEntered).not.toHaveBeenCalled();
      expect(onExited).not.toHaveBeenCalled();
      warnedOnce('TransitionProps');
    });
  });
});
