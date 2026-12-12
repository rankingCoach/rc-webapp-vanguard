import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@test-utils/test-utils';
import { createRef } from 'react';
import { expect, it, vi } from 'vitest';
import { PlacePermissionSelect } from './PlacePermissionSelect';

const labels = { label: 'ADO may do here', valueLabel: 'Read only', testId: 'place-level' };

it('exposes the native trigger and requests menu changes without owning the open state', () => {
  const onOpenChange = vi.fn();
  const triggerRef = createRef<HTMLButtonElement>();
  const { rerender } = render(<PlacePermissionSelect {...labels} open={false} onOpenChange={onOpenChange} triggerRef={triggerRef} />);
  const button = screen.getByRole('button', { name: labels.label });
  expect(triggerRef.current).toBe(button);
  expect(button).toHaveTextContent(labels.valueLabel);
  expect(button).toHaveAttribute('aria-haspopup', 'menu');
  fireEvent.keyDown(button, { key: 'ArrowDown' });
  expect(onOpenChange).toHaveBeenLastCalledWith(true);
  expect(button).toHaveAttribute('aria-expanded', 'false');

  rerender(<PlacePermissionSelect {...labels} open popup="dialog" onOpenChange={onOpenChange} />);
  expect(button).toHaveAttribute('aria-haspopup', 'dialog');
  expect(button).toHaveAttribute('aria-expanded', 'true');
  fireEvent.keyDown(button, { key: 'ArrowDown' });
  expect(onOpenChange).toHaveBeenCalledTimes(1);
  fireEvent.click(button);
  expect(onOpenChange).toHaveBeenLastCalledWith(false);
});

it('preserves the saving and saved indicators and the disabled state', () => {
  const onOpenChange = vi.fn();
  const { rerender } = render(<PlacePermissionSelect {...labels} open={false} onOpenChange={onOpenChange} status="saving" />);
  const button = screen.getByTestId(labels.testId);
  expect(button).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByTestId('place-level-saving')).toBeInTheDocument();

  rerender(<PlacePermissionSelect {...labels} open={false} onOpenChange={onOpenChange} status="saved" isDisabled />);
  expect(button).toBeDisabled();
  expect(button).toHaveAttribute('aria-busy', 'false');
  expect(screen.getByTestId('place-level-saved')).toBeInTheDocument();
  expect(screen.queryByTestId('place-level-saving')).not.toBeInTheDocument();
  fireEvent.click(button);
  fireEvent.keyDown(button, { key: 'ArrowDown' });
  expect(onOpenChange).not.toHaveBeenCalled();
});

it('describes the selected permission on the closed trigger and updates it with the value', () => {
  const onOpenChange = vi.fn();
  const { rerender } = render(
    <PlacePermissionSelect {...labels} valueLabel="Ask first" open={false} onOpenChange={onOpenChange} />,
  );
  const trigger = screen.getByRole('button', { name: labels.label, expanded: false });
  expect(trigger).toHaveAccessibleDescription('Ask first');

  rerender(<PlacePermissionSelect {...labels} open={false} onOpenChange={onOpenChange} />);
  expect(trigger).toHaveAccessibleDescription(labels.valueLabel);
});
