import { act, fireEvent, render } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

// K 1.4 / plan §38.6: after a blur on a never-pressed ButtonBase, the lazily mounted ripple ran an EMPTY stop
// (`setState(prev => prev)`) on the just-committed ButtonBase fiber, which React cannot eager-skip: one extra bail-out
// render + commit per interaction. ButtonBase calls useRipple once per render, so counting its calls counts renders.
const renders = vi.hoisted(() => ({ n: 0 }));
vi.mock('./use-ripple', async (importOriginal) => {
  const mod = await importOriginal<typeof import('./use-ripple')>();
  return {
    ...mod,
    useRipple: (...args: Parameters<typeof mod.useRipple>) => {
      renders.n += 1;
      return mod.useRipple(...args);
    },
  };
});

import { ButtonBase } from './ButtonBase';

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });

describe('ButtonBase commits on blur (K 1.4)', () => {
  it('a focused, never-pressed item renders exactly once when focus leaves (no empty ripple stop render)', async () => {
    const view = render(
      <ButtonBase component="li" role="menuitem" tabIndex={0}>
        {'opt'}
      </ButtonBase>,
    );
    const item = view.getByRole('menuitem');
    await act(async () => item.focus());
    await settle();
    renders.n = 0;
    await act(async () => {
      fireEvent.pointerDown(document.body);
      fireEvent.mouseDown(document.body);
      item.blur();
    });
    await settle();
    expect(renders.n).toBe(1);
  });

  it('control: a pressed item keeps the same render count through press, release and blur', async () => {
    const view = render(<ButtonBase>{'press'}</ButtonBase>);
    const button = view.getByRole('button');
    renders.n = 0;
    await act(async () => {
      fireEvent.mouseDown(button, { button: 0, clientX: 4, clientY: 4 });
      button.focus();
    });
    await settle();
    await act(async () => fireEvent.mouseUp(button, { button: 0 }));
    await settle();
    await act(async () => fireEvent.click(button));
    await act(async () => button.blur());
    await settle();
    // Pinned on 688dc23b before the fix (start, stop, ripple exit and blur each commit once).
    expect(renders.n).toBe(PRESS_CYCLE_RENDERS);
  });
});

// Measured on 688dc23b (pre-fix) and kept: the fix must not change the pressed cycle.
const PRESS_CYCLE_RENDERS = 4;
