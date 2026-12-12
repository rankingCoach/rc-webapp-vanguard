import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { ButtonTypes } from '@vanguard/Button/Button';
import { PublishingBoardCTA } from './PublishingBoardCTA';

test('lets the host hide the primary action and open sync settings independently', () => {
  const onClick = vi.fn();
  const onSyncSettings = vi.fn();
  const props = { type: ButtonTypes.muted as const, children: 'Connect', onClick, onSyncSettings };
  const { rerender } = render(<PublishingBoardCTA {...props} />);
  fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
  expect(onClick).toHaveBeenCalledOnce();

  rerender(<PublishingBoardCTA {...props} hideCTA inCard />);
  expect(screen.queryByRole('button', { name: 'Connect' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Sync settings' }));
  expect(onSyncSettings).toHaveBeenCalledOnce();
});
