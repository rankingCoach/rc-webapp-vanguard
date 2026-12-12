import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@test-utils/test-utils';
import { createRef } from 'react';
import { expect, it, vi } from 'vitest';
import { EngagementPlannerPreviewSlotItem } from './EngagementPlannerPreviewSlotItem';

it('lays out an event and forwards activation and the positioning ref to the host', () => {
  const innerRef = createRef<HTMLDivElement>();
  const onClick = vi.fn();
  render(
    <EngagementPlannerPreviewSlotItem eventsCount={4} size={2} isPast={false} isToday innerRef={innerRef} onClick={onClick}>
      <span>Scheduled post</span>
    </EngagementPlannerPreviewSlotItem>,
  );
  expect(innerRef.current).toHaveAttribute('data-date-state', 'today');
  expect(innerRef.current).toHaveStyle({ flex: '1 1 50%' });
  fireEvent.click(screen.getByText('Scheduled post'));
  expect(onClick).toHaveBeenCalledOnce();
});

it('renders an empty slot and gives past paint priority if date flags overlap', () => {
  const innerRef = createRef<HTMLDivElement>();
  render(<EngagementPlannerPreviewSlotItem eventsCount={0} isPast isToday innerRef={innerRef} />);
  expect(innerRef.current).toBeEmptyDOMElement();
  expect(innerRef.current).toHaveAttribute('data-date-state', 'past');
  expect(innerRef.current?.style.flex).toBe('');
});
