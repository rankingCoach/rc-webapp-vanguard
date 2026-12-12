import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { expect, it, vi } from 'vitest';
import { EngagementPlannerPreviewSlot } from './EngagementPlannerPreviewSlot';

it('renders ordered preview cells, including gaps, and shares the row count with each cell', () => {
  const onClick = vi.fn();
  const innerRef = createRef<HTMLDivElement>();
  const items = [
    { id: 'gap', isPast: true, isToday: true },
    { id: 'post', isPast: false, isToday: true, children: 'Scheduled post', innerRef, onClick },
  ];
  const { container, rerender } = render(<EngagementPlannerPreviewSlot items={items} />);
  const cells = () => [...container.querySelectorAll<HTMLElement>('[data-slot="engagement-planner-preview-slot-item"]')];

  expect(cells().map((cell) => cell.textContent)).toEqual(['', 'Scheduled post']);
  expect(cells().map((cell) => cell.style.flexBasis)).toEqual(['50%', '50%']);
  expect(cells()[0]).toHaveAttribute('data-date-state', 'past');
  expect(cells()[1]).toHaveAttribute('data-date-state', 'today');
  expect(innerRef.current).toBe(cells()[1]);
  fireEvent.click(screen.getByText('Scheduled post'));
  expect(onClick).toHaveBeenCalledOnce();

  rerender(<EngagementPlannerPreviewSlot items={[items[1]]} />);
  expect(cells()[0].style.flexBasis).toBe('100%');
});
