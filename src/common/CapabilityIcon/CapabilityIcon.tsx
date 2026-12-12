import type { ReactNode } from 'react';
import styles from './CapabilityIcon.module.scss';

export interface CapabilityIconProps {
  capability: string;
  mark: ReactNode;
  size?: number;
  testId?: string;
}

export const CapabilityIcon = ({
  capability,
  mark,
  size = 12,
  testId = `capability-icon-${capability.toLowerCase()}`,
}: CapabilityIconProps) => (
  <span className={styles.mark} style={{ width: size, height: size }} data-testid={testId} aria-hidden="true">
    {mark}
  </span>
);
