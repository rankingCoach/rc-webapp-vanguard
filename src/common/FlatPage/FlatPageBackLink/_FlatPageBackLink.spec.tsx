import { fireEvent, render, screen } from '@test-utils/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { FlatPageBackLink } from './FlatPageBackLink';

describe('FlatPageBackLink', () => {
  it('hands a route-only back link to onNavigate', () => {
    const onNavigate = vi.fn();
    render(
      <FlatPageBackLink label="Review booster" to="/reputation/review-booster" onNavigate={onNavigate} testId="back" />,
    );
    fireEvent.click(screen.getByTestId('back'));
    expect(onNavigate).toHaveBeenCalledWith('/reputation/review-booster');
  });

  it('prefers onClick over the route', () => {
    const onClick = vi.fn();
    const onNavigate = vi.fn();
    render(<FlatPageBackLink label="Back" to="/somewhere" onClick={onClick} onNavigate={onNavigate} testId="back" />);
    fireEvent.click(screen.getByTestId('back'));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onNavigate).not.toHaveBeenCalled();
  });
});
