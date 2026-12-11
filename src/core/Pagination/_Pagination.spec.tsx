import '@testing-library/jest-dom/vitest';

import { act, fireEvent, render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';

import { Pagination, type PaginationProps } from './Pagination';

describe('Pagination', () => {
  test('renders the pages and marks the controlled current page', () => {
    render(<Pagination count={5} page={2} shape="rounded" className="custom" />);
    expect(screen.getByTestId('pagination')).toHaveClass('custom');
    expect(screen.getByRole('button', { name: 'page 2' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Go to page 5' })).toBeInTheDocument();
  });

  test('onPageChange receives the 1-based page (RankingsInsightWidget pattern)', () => {
    const onPageChange = vi.fn();
    render(<Pagination count={5} page={1} onPageChange={onPageChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Go to page 3' }));
    expect(onPageChange).toHaveBeenCalledWith(3, expect.objectContaining({ reason: 'item-press', event: expect.any(MouseEvent) }));
    fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
    expect(onPageChange).toHaveBeenLastCalledWith(2, expect.objectContaining({ reason: 'next-press', event: expect.any(MouseEvent) }));
  });

  test('cancel keeps the uncontrolled page and focus when the next button would become disabled', () => {
    const onPageChange = vi.fn<NonNullable<PaginationProps['onPageChange']>>((_page, details) => details.cancel());
    render(<Pagination count={3} defaultPage={2} onPageChange={onPageChange} />);
    const next = screen.getByRole('button', { name: 'Go to next page' });
    act(() => next.focus());
    fireEvent.click(next);

    expect(screen.getByRole('button', { name: 'page 2' })).toHaveAttribute('aria-current', 'page');
    expect(next).toHaveFocus();
    expect(next).toBeEnabled();
    expect(onPageChange).toHaveBeenCalledExactlyOnceWith(
      3, expect.objectContaining({ reason: 'next-press', event: expect.any(MouseEvent), canceled: true }),
    );
  });

  test('disabled disables every page button', () => {
    render(<Pagination count={3} disabled />);
    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled();
  });
});
