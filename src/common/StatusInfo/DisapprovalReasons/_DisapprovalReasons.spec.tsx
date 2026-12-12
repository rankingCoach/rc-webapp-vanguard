import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { DisapprovalReasons } from './DisapprovalReasons';

test('handles absent reasons and delegates policy navigation for a listed reason', () => {
  const { container, rerender } = render(<DisapprovalReasons />);
  expect(container).toBeEmptyDOMElement();
  const onReadReason = vi.fn();
  rerender(<DisapprovalReasons disapprovalReasons={['Unsupported claim']} onReadReason={onReadReason} />);
  expect(screen.getByText('Unsupported claim')).toBeVisible();
  fireEvent.click(screen.getByText('Read more about the issue'));
  expect(onReadReason).toHaveBeenCalledWith('Unsupported claim');
});
