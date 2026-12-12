/**
 * MUI upgrade contract (S0): Textarea = InputBase(multiline) -> MUI TextField multiline ->
 * TextareaAutosize. (`.MuiInputBase-inputMultiline` is NOT asserted: the composed class is removed in v9
 * and its InputBase.scss rule is empty; the observable textarea + rows/height contract is asserted instead.)
 */
import userEvent from '@testing-library/user-event';
import React, { createRef, MutableRefObject } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { fireEvent, render, screen } from '../../../test-utils/test-utils';
import { Textarea as WordPressTextarea } from '../../index-wordpress';
import type { NonCancelableChangeDetails, ValueChangeHandler } from '../../primitives/core/change-details';
import { VanguardThemeProvider } from '../VanguardThemeProvider/VanguardThemeProvider';
import { getRowsBasedOnContent, Textarea } from './Textarea';

vi.mock('lottie-web', () => ({ default: {} }));
vi.mock('lottie-web/build/player/lottie_light', () => ({ default: {} }));

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => vi.stubGlobal('ResizeObserver', ResizeObserverStub));
afterEach(() => vi.unstubAllGlobals());

const visibleTextarea = (container: HTMLElement) =>
  container.querySelector('textarea:not([aria-hidden])') as HTMLTextAreaElement;

describe('Textarea', () => {
  test('renders a labelled autosizing textarea plus the hidden MUI shadow textarea', () => {
    const { container } = render(<Textarea id="ta" label="Bio" />);
    const ta = screen.getByLabelText(/Bio/) as HTMLTextAreaElement;
    expect(ta.tagName).toBe('TEXTAREA');
    expect(ta).toBe(visibleTextarea(container));
    const shadow = container.querySelector('textarea[aria-hidden="true"]') as HTMLTextAreaElement;
    expect(shadow.readOnly).toBe(true);
    expect(shadow.tabIndex).toBe(-1);
  });

  test('container takes className and 100% width; testId goes to the MUI root', () => {
    const { container } = render(<Textarea className="ta-outer" testId="ta-tid" />);
    const outer = container.firstElementChild as HTMLElement;
    expect(outer.className).toBe('ta-outer');
    expect(outer.style.width).toBe('100%');
    const tidEl = screen.getByTestId('ta-tid');
    // the MUI TextField root: wraps the label, the input and the helper text
    expect(tidEl.tagName).toBe('DIV');
    expect(tidEl.querySelector('input, textarea')).not.toBeNull();
    expect(tidEl.parentElement?.classList.contains('vanguard-input')).toBe(true);
  });

  test('defaults: static (shrunk) label and a visible counter', () => {
    const { container } = render(<Textarea id="ta" label="Bio" maxLength={20} />);
    expect(document.getElementById('ta-label')?.getAttribute('data-shrink')).toBe('true');
    expect(container.querySelector('.vanguard-input-counter')?.textContent).toBe('0/20');
  });

  test('counter=false hides the counter; labelType=floating un-shrinks the empty label', () => {
    const { container } = render(<Textarea id="ta" label="Bio" counter={false} labelType="floating" />);
    expect(container.querySelector('.vanguard-input-counter')).toBeNull();
    expect(document.getElementById('ta-label')?.getAttribute('data-shrink')).toBe('false');
  });

  test('Enter is prevented by default (no line breaks) and allowed with allowBreakLines', () => {
    const { container, rerender } = render(<Textarea />);
    expect(fireEvent.keyDown(visibleTextarea(container), { key: 'Enter', code: 'Enter' })).toBe(false);
    rerender(<Textarea allowBreakLines />);
    expect(fireEvent.keyDown(visibleTextarea(container), { key: 'Enter', code: 'Enter' })).toBe(true);
  });

  test('highlights URLs (red) and length overflow by default', async () => {
    const user = userEvent.setup();
    const { container } = render(<Textarea maxLength={5} />);
    await user.type(visibleTextarea(container), 'www.a.de');
    const marks = container.querySelectorAll('.vanguard-input-highlights .vanguard-input-mark-red');
    expect(marks.length).toBeGreaterThan(0);
  });

  test('controlled value + onValueChange', () => {
    const seen: string[] = [];
    const onValueChange = vi.fn((value: string) => seen.push(value));
    const { container } = render(<Textarea value="abc" onValueChange={onValueChange} />);
    expect(visibleTextarea(container).value).toBe('abc');
    fireEvent.change(visibleTextarea(container), { target: { value: 'abcd' } });
    expect(seen).toEqual(['abcd']);
  });

  test('onValueChange reports edited text with the original keyboard input event and no cancellation', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<ValueChangeHandler<string, NonCancelableChangeDetails<'input-change' | 'imperative'>>>();
    const { container } = render(<Textarea defaultValue="a" onValueChange={onValueChange} />);
    const textarea = visibleTextarea(container);
    const nativeInput = vi.fn();
    textarea.addEventListener('input', nativeInput);

    await user.type(textarea, 'b');

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
      'ab',
      expect.objectContaining({ reason: 'input-change', source: 'keyboard' }),
    );
    const details = onValueChange.mock.calls[0][1];
    expect(details.event).toBe(nativeInput.mock.calls[0][0]);
    expect(details).not.toHaveProperty('cancel');
    expect(details).not.toHaveProperty('canceled');
    expect(textarea.value).toBe('ab');
  });

  test('onValueChange reports pointer-led edits while an explicit null keeps the textarea empty', () => {
    const onValueChange = vi.fn();
    const { container } = render(<Textarea value={null} onValueChange={onValueChange} />);
    const textarea = visibleTextarea(container);

    fireEvent(textarea, new MouseEvent('pointerdown', { bubbles: true }));
    fireEvent.input(textarea, { target: { value: 'edited' } });

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
      'edited',
      expect.objectContaining({ reason: 'input-change', source: 'mouse' }),
    );
    expect(textarea.value).toBe('');
  });

  test('the core textarea ignores the 4.0 callback when supplied through a spread', () => {
    const onChange = vi.fn();
    const legacyProps = { label: 'Bio', onChange };
    const { container } = render(<Textarea {...legacyProps} />);

    fireEvent.input(visibleTextarea(container), { target: { value: 'edited' } });

    expect(onChange).not.toHaveBeenCalled();
  });

  test('keeps an explicit null empty even when the form binding contains text', () => {
    const formconfig = { _inputRef: { current: null }, stateValue: 'https://example.com' };
    const onValueChange = vi.fn();
    const { container } = render(
      <Textarea value={null} formconfig={formconfig} triggerChangeOnStateFieldChange onValueChange={onValueChange} />,
    );

    expect.soft(visibleTextarea(container).value).toBe('');
    expect.soft(container.querySelector('.vanguard-input-highlights')?.textContent).toBe('');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  test('disabled / required / placeholder reach the textarea', () => {
    const { container } = render(<Textarea disabled required placeholder="Write" />);
    const ta = visibleTextarea(container);
    expect(ta.disabled).toBe(true);
    expect(ta.required).toBe(true);
    expect(ta.placeholder).toBe('Write');
  });

  test.each([
    ['Core', Textarea],
    ['WordPress', WordPressTextarea],
  ] as const)('%s readonly textarea remains focusable and submits its original value', async (_entry, Component) => {
    const user = userEvent.setup();
    const onInput = vi.fn();
    const namedField = { textFieldProps: { name: 'notes' } };
    const { container } = render(
      <form aria-label="Destination settings">
        <Component {...namedField} label="Notes" defaultValue="original" readonly allowBreakLines onInput={onInput} />
      </form>,
    );
    const textarea = visibleTextarea(container);

    await user.tab();
    expect(textarea).toHaveFocus();
    expect(textarea).toHaveAttribute('readonly');
    expect(textarea).toBeEnabled();
    await user.keyboard('{End}{Enter}updated');
    await user.paste('pasted');
    expect(textarea).toHaveValue('original');
    expect(onInput).not.toHaveBeenCalled();
    const form = screen.getByRole<HTMLFormElement>('form', { name: 'Destination settings' });
    expect(new FormData(form).get('notes')).toBe('original');
  });

  test('inputRef receives the visible textarea', () => {
    const inputRef = createRef<HTMLTextAreaElement>() as MutableRefObject<HTMLTextAreaElement | null>;
    const { container } = render(<Textarea inputRef={inputRef} />);
    expect(inputRef.current).toBe(visibleTextarea(container));
  });

  test('[v5-quirk] minRows/maxRows drive TextareaAutosize; no rows attribute is rendered', () => {
    // Baseline characterization: not a promised contract.
    // MUI InputBase spreads `rows: undefined` after TextareaAutosize's `rows={minRows}`, so the attribute is
    // absent and the height comes from autosize (measured in the browser contract story).
    const { container } = render(<Textarea minRows={4} maxRows={8} />);
    expect(visibleTextarea(container).getAttribute('rows')).toBeNull();
  });

  test('isLoading renders min(minRows,maxRows)+1 skeleton lines', () => {
    const { container } = render(<Textarea isLoading minRows={2} maxRows={5} />);
    expect(container.querySelector('.vanguard-input-skeleton')?.children).toHaveLength(3);
  });

  test.each([
    ['classic', 4],
    ['designLanguage', 4],
    ['default', 2],
  ] as const)('preserves the unconfigured %s loading height', (preset, lines) => {
    const { container } = render(
      <VanguardThemeProvider config={{ preset, ownSwitch: true }}>
        <Textarea isLoading />
      </VanguardThemeProvider>,
    );
    expect(container.querySelector('.vanguard-input-skeleton')?.children).toHaveLength(lines);
  });

  test('uses the project minimum in the default look and gives the instance minimum precedence', () => {
    const { container } = render(
      <VanguardThemeProvider config={{ preset: 'default', ownSwitch: true, components: { Textarea: { minRows: 3 } } }}>
        <Textarea isLoading />
        <Textarea isLoading minRows={2} />
        <WordPressTextarea isLoading />
      </VanguardThemeProvider>,
    );
    expect(
      Array.from(container.querySelectorAll('.vanguard-input-skeleton'), (skeleton) => skeleton.children.length),
    ).toEqual([4, 3, 4]);
  });

  test('adornment is rendered as MUI startAdornment', () => {
    const { container } = render(<Textarea adornment={<span data-testid="ta-start">S</span>} />);
    const root = container.querySelector('.MuiOutlinedInput-root') as HTMLElement;
    expect(root.firstElementChild).toBe(screen.getByTestId('ta-start'));
    expect(screen.getByTestId('ta-start').nextElementSibling).toBe(visibleTextarea(container));
  });

  test('[v5-quirk] getRowsBasedOnContent is an exported no-op', () => {
    // Baseline characterization: not a promised contract.
    expect(getRowsBasedOnContent('a\nb', 1, 3)).toBeUndefined();
  });
});

describe('WordPress Textarea', () => {
  test('leaves undefined uncontrolled and passes the 4.0 React ChangeEvent', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn((event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      expect(event.type).toBe('change');
      expect(event.currentTarget).toBe(textarea);
      expect(event.currentTarget.value).toBe('ab');
      expect(event.nativeEvent).toBeInstanceOf(Event);
    });
    const { container } = render(<WordPressTextarea value={undefined} defaultValue="a" onChange={onChange} />);
    const textarea = visibleTextarea(container);

    await user.type(textarea, 'b');

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(textarea.value).toBe('ab');
  });
});
