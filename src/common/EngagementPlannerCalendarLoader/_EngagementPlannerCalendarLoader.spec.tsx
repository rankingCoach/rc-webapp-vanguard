import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { EngagementPlannerCalendarLoader } from './EngagementPlannerCalendarLoader';

test('shows seven days and their event skeletons only while loading', () => {
  const { container, rerender } = render(<EngagementPlannerCalendarLoader loading={false} />);
  expect(container).toBeEmptyDOMElement();

  rerender(<EngagementPlannerCalendarLoader loading />);
  const week = container.firstElementChild;
  expect(week?.children).toHaveLength(7);
  expect(screen.getAllByTestId('Skeleton')).toHaveLength(27);

  rerender(<EngagementPlannerCalendarLoader loading={false} />);
  expect(container).toBeEmptyDOMElement();
});
