import { act, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

test('keeps entered content visible when the previous exit resolves late', async () => {
  // The shared test setup loads Vanguard before this file. Reload the component with a controlled animation driver.
  vi.resetModules();
  const capture = vi.fn((condition: boolean, _setVisibility: (visible: boolean) => void) => ({
    opacity: condition ? 1 : 0,
  }));
  vi.doMock('./animated-contitional-animations', async (importOriginal) => ({
    ...await importOriginal<typeof import('./animated-contitional-animations')>(),
    animationConditionalBaseAnimation: capture,
  }));
  const { AnimatedConditional } = await import('./AnimatedConditional');
  vi.doUnmock('./animated-contitional-animations');

  const renderWarning = (pending: boolean) => (
    <AnimatedConditional condition={pending}>
      <p>You have requested to pause the campaign!</p>
    </AnimatedConditional>
  );
  const { rerender } = render(renderWarning(false));
  const [, finishExit] = capture.mock.lastCall!;

  rerender(renderWarning(true));
  const [, startEnter] = capture.mock.lastCall!;
  act(() => startEnter(true));
  expect(screen.getByText('You have requested to pause the campaign!')).toBeVisible();

  act(() => finishExit(false));

  expect(screen.getByText('You have requested to pause the campaign!')).toBeVisible();
});
