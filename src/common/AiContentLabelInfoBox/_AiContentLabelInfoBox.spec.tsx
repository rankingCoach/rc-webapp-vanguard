import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { AiContentLabelInfoBox } from './AiContentLabelInfoBox';

test('only shows the notice when required and delegates Read more', () => {
  const onReadMore = vi.fn();
  const { rerender } = render(<AiContentLabelInfoBox required={false} onReadMore={onReadMore} />);
  expect(screen.queryByTestId('ai-content-label-info-box')).not.toBeInTheDocument();

  rerender(<AiContentLabelInfoBox required onReadMore={onReadMore} testId="planner-ai-notice" />);
  expect(screen.getByTestId('planner-ai-notice')).toBeInTheDocument();
  expect(screen.getByText(/Created with AI/)).toBeInTheDocument();
  fireEvent.click(screen.getByText('Read more'));
  expect(onReadMore).toHaveBeenCalledOnce();
});
