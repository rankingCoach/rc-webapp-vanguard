import { fireEvent, render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { EntityListError } from './EntityListError';

describe('EntityListError', () => {
  it('renders the EmptyStateBlock with the danger disc and retries', () => {
    const onRetry = vi.fn();
    render(<EntityListError onRetry={onRetry} />);
    expect(screen.getByTestId('entity-list-error').getAttribute('data-slot')).toBe('empty-state-block');
    expect(screen.getByTestId('entity-list-error-icon').querySelector('svg')).not.toBeNull();
    expect(screen.queryByText('Something went wrong. Please try again.')).not.toBeNull();
    fireEvent.click(screen.getByTestId('entity-list-error-retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('leaves out the retry button without onRetry', () => {
    render(<EntityListError />);
    expect(screen.queryByTestId('entity-list-error-retry')).toBeNull();
  });
});
