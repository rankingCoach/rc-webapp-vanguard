import { ConnectionChip } from '@common/ConnectionChip/ConnectionChip';
import { escapeHtmlText } from '@helpers/escape-html-text';
import type { ReactNode } from 'react';
import styles from './CapabilityChip.module.scss';

export interface CapabilityChipProps {
  capabilityLabel: string;
  levelLabel: string;
  icon: ReactNode;
  isAboveReading: boolean;
  testId: string;
}

/** A localized capability and access level with its host-provided product mark. */
export const CapabilityChip = ({ capabilityLabel, levelLabel, icon, isAboveReading, testId }: CapabilityChipProps) => (
  <span className={isAboveReading ? styles.accent : styles.neutral}>
    <ConnectionChip
      text={escapeHtmlText(`${capabilityLabel} · ${levelLabel}`)}
      translate={false}
      tone={isAboveReading ? 'accent' : 'neutral'}
      isStrong={isAboveReading}
      leading={icon}
      testId={testId}
    />
  </span>
);
