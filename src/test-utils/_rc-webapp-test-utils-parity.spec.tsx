import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import {
  closeModal,
  expectError,
  fireClickEvent,
  render,
  renderWithDesignLanguage,
  screen,
  wait,
} from '@test-utils/test-utils';
import React, { useEffect, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

/**
 * rc-webapp's spec helpers and setup that ported specs rely on (G1 integration): `fireClickEvent`, `wait`,
 * `closeModal`, `expectError` from `@test-utils/test-utils` and jest-dom matchers without an import. Plus
 * `renderWithDesignLanguage` (D10): renders with the design-language body attribute on or off.
 * Same names and behaviour as rc-webapp html/react/test-utils/test-utils.tsx and vitest.setup.ts.
 */
const Delayed = () => {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    setTimeout(() => setShown(true), 5);
  }, []);
  return shown ? <span>later</span> : null;
};

const Broken = () => {
  throw new Error('broken on purpose');
};

const Probe = () => <span>{useHasDesignLanguageAttribute() ? 'dl' : 'classic'}</span>;

describe('rc-webapp test utils in Vanguard', () => {
  it('has the jest-dom matchers without an import', () => {
    render(<button type="button">go</button>);
    expect(screen.getByRole('button')).toBeInTheDocument();
    expect(screen.getByRole('button')).toHaveTextContent('go');
  });

  it('fireClickEvent clicks like a user', async () => {
    const onClick = vi.fn();
    render(
      <button type="button" onClick={onClick}>
        go
      </button>,
    );
    await fireClickEvent(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('wait resolves inside act', async () => {
    render(<Delayed />);
    await wait(20);
    expect(screen.getByText('later')).toBeInTheDocument();
  });

  it('closeModal clicks the negative or positive modal CTA', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onNegative = vi.fn();
    const onPositive = vi.fn();
    render(
      <>
        <button type="button" data-testid="modal-negative-cta" onClick={onNegative}>
          no
        </button>
        <button type="button" data-testid="modal-positive-cta" onClick={onPositive}>
          yes
        </button>
      </>,
    );
    const closing = closeModal();
    await vi.advanceTimersByTimeAsync(1000);
    await closing;
    const closingPositive = closeModal(true);
    await vi.advanceTimersByTimeAsync(1000);
    await closingPositive;
    vi.useRealTimers();
    expect(onNegative).toHaveBeenCalledTimes(1);
    expect(onPositive).toHaveBeenCalledTimes(1);
  });

  it('expectError asserts a render error and keeps the console quiet', () => {
    const error = vi.spyOn(console, 'error');
    expectError(() => render(<Broken />), 'broken on purpose');
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it.each([true, false])('renderWithDesignLanguage(%s) sets the body attribute and resets it after the test', (on) => {
    renderWithDesignLanguage(on, <Probe />);
    expect(screen.getByText(on ? 'dl' : 'classic')).toBeInTheDocument();
  });

  it('starts every test without the design-language attribute', () => {
    expect(document.body).not.toHaveAttribute('data-design-language');
  });
});
