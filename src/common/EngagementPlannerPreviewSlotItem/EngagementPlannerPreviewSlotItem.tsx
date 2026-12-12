import type { ReactNode, Ref } from 'react';
import styles from './EngagementPlannerPreviewSlotItem.module.scss';

export interface EngagementPlannerPreviewSlotItemProps {
  children?: ReactNode;
  eventsCount: number;
  isPast: boolean;
  isToday: boolean;
  size?: number;
  innerRef?: Ref<HTMLDivElement>;
  onClick?: () => void;
}

/** One calendar preview cell. The host supplies the formatted date or event content. */
export const EngagementPlannerPreviewSlotItem = ({
  children,
  eventsCount,
  isPast,
  isToday,
  size = 1,
  innerRef,
  onClick,
}: EngagementPlannerPreviewSlotItemProps) => (
  <div
    ref={innerRef}
    className={styles.item}
    data-slot="engagement-planner-preview-slot-item"
    data-date-state={isPast ? 'past' : isToday ? 'today' : undefined}
    onClick={onClick}
    style={eventsCount > 0 ? { flex: `1 1 ${(100 / eventsCount) * size}%` } : undefined}
  >
    {children}
  </div>
);
