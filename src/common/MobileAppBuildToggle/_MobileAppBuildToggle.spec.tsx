import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { MobileAppBuildToggle } from './MobileAppBuildToggle';

test('omits the build selector when the host does not allow access', () => {
  render(<MobileAppBuildToggle build="production" canChooseBuild={false} onBuildChange={vi.fn()} />);
  expect(screen.queryByRole('group')).not.toBeInTheDocument();
});

test('keeps one selection and forwards only a new build', () => {
  const onBuildChange = vi.fn();
  render(<MobileAppBuildToggle build="production" canChooseBuild onBuildChange={onBuildChange} />);
  const prod = screen.getByRole('button', { name: 'Prod' });
  expect(prod).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(prod);
  expect(onBuildChange).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Dev' }));
  expect(onBuildChange).toHaveBeenCalledExactlyOnceWith('dev');
  expect(prod).toHaveAttribute('aria-pressed', 'true');
});
