import '@testing-library/jest-dom/vitest';
import { act, fireEvent, render, screen, waitFor } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { DropdownMenu } from './DropdownMenu';

const items = [{ title: 'Choose me' }];

it.each([
  ['Escape', 'escape-key'],
  ['Tab', 'focus-out'],
] as const)('reports %s with its native keyboard event', (key, reason) => {
  const onOpenChange = vi.fn();
  render(<DropdownMenu open items={items} onOpenChange={onOpenChange} />);
  const item = screen.getByRole('menuitem');
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  fireEvent(item, event);
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(
    false,
    expect.objectContaining({ reason, source: 'keyboard', event }),
  );
});

it.each([
  ['{Enter}', 'Enter'],
  ['[Space]', ' '],
] as const)('reports keyboard item activation with %s', async (input, key) => {
  const onOpenChange = vi.fn();
  const onClick = vi.fn();
  render(<DropdownMenu open items={[{ ...items[0], onClick }]} onOpenChange={onOpenChange} />);
  await waitFor(() => expect(screen.getByRole('menuitem')).toHaveFocus());
  await userEvent.keyboard(input);
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(
    false,
    expect.objectContaining({
      reason: 'item-press',
      source: 'keyboard',
      event: expect.objectContaining({ key }),
    }),
  );
  expect(onOpenChange.mock.calls[0][1].event).toBeInstanceOf(KeyboardEvent);
});

it('reports pointer item activation with its original event', () => {
  const onOpenChange = vi.fn();
  render(<DropdownMenu open items={items} onOpenChange={onOpenChange} />);
  const event = new MouseEvent('click', { bubbles: true });
  fireEvent(screen.getByRole('menuitem'), event);
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(
    false,
    expect.objectContaining({ reason: 'item-press', source: 'mouse', event }),
  );
});

it('reports outside press and leaves the open state with its host', async () => {
  const onOpenChange = vi.fn((_open, details) => details.cancel());
  const { container, rerender } = render(
    <div>
      <button type="button">Outside</button>
      <DropdownMenu open items={items} onOpenChange={onOpenChange} />
    </div>,
  );
  expect(screen.getByRole('menu')).toBeInTheDocument();
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  const event = new MouseEvent('click', { bubbles: true, cancelable: true });
  fireEvent(screen.getByRole('button', { name: 'Outside' }), event);
  expect(event.defaultPrevented).toBe(false);
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(
    false,
    expect.objectContaining({ reason: 'outside-press', source: 'mouse', event, canceled: true }),
  );
  expect(container.querySelector('[data-slot="dropdown-menu"]')).toHaveAttribute('data-open');
  rerender(<DropdownMenu open={false} items={items} onOpenChange={onOpenChange} />);
  expect(container.querySelector('[data-slot="dropdown-menu"]')).not.toHaveAttribute('data-open');
});

it.each([false, true])('allows native Tab navigation without a close handler (shift %s)', (shiftKey) => {
  render(<DropdownMenu open items={items} />);
  const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true });
  fireEvent(screen.getByRole('menuitem'), event);
  expect(event.defaultPrevented).toBe(false);
});

it('allows native outside clicks without a close handler', async () => {
  render(
    <>
      <button type="button">Outside</button>
      <DropdownMenu open items={items} />
    </>,
  );
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  const event = new MouseEvent('click', { bubbles: true, cancelable: true });
  fireEvent(screen.getByRole('button', { name: 'Outside' }), event);
  expect(event.defaultPrevented).toBe(false);
});
