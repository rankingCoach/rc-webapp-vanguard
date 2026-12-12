import type { Key } from 'react';
import { EngagementPlannerPreviewSlotItem, type EngagementPlannerPreviewSlotItemProps } from '../EngagementPlannerPreviewSlotItem/EngagementPlannerPreviewSlotItem';
import styles from './EngagementPlannerPreviewSlot.module.scss';

export interface EngagementPlannerPreviewSlotEntry extends Omit<EngagementPlannerPreviewSlotItemProps, 'eventsCount'> {
  id: Key;
}

export interface EngagementPlannerPreviewSlotProps {
  items: readonly EngagementPlannerPreviewSlotEntry[];
}

export const EngagementPlannerPreviewSlot = ({ items }: EngagementPlannerPreviewSlotProps) => (
  <div className={styles.slot} data-slot="engagement-planner-preview-slot">
    {items.map(({ id, ...item }) => (
      <EngagementPlannerPreviewSlotItem key={id} {...item} eventsCount={items.length} />
    ))}
  </div>
);
