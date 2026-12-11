import { fireEvent, render, screen, waitFor } from '@test-utils/test-utils';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EntityListError } from './EntityListError';

vi.mock('@vanguard/StyledSVG/StyledSVG', () => ({
  StyledSVG: (props: { src?: string }) => <img data-testid="entity-list-error-picture" src={props.src} alt="" />,
}));

describe('EntityListError', () => {
  afterEach(() => {
    document.body.removeAttribute('data-design-language');
  });

  it('renders the classic picture block without the design-language attribute', async () => {
    const onRetry = vi.fn();
    render(<EntityListError onRetry={onRetry} />);
    await waitFor(() => expect(screen.getByTestId('entity-list-error-picture').getAttribute('src')).toBeTruthy());
    expect(screen.getByTestId('entity-list-error').getAttribute('data-slot')).toBeNull();
    expect(screen.queryByText('Something went wrong. Please try again.')).not.toBeNull();
    fireEvent.click(screen.getByTestId('entity-list-error-retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders the EmptyStateBlock with the danger disc under the design-language attribute', () => {
    document.body.setAttribute('data-design-language', '');
    const onRetry = vi.fn();
    render(<EntityListError onRetry={onRetry} />);
    expect(screen.getByTestId('entity-list-error').getAttribute('data-slot')).toBe('empty-state-block');
    expect(screen.getByTestId('entity-list-error-icon').querySelector('svg')).not.toBeNull();
    fireEvent.click(screen.getByTestId('entity-list-error-retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('leaves out the retry button without onRetry in both states', () => {
    render(<EntityListError />);
    expect(screen.queryByTestId('entity-list-error-retry')).toBeNull();
    document.body.setAttribute('data-design-language', '');
    render(<EntityListError />);
    expect(screen.queryByTestId('entity-list-error-retry')).toBeNull();
  });
});
