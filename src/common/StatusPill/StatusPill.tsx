import { classNames } from '@helpers/classNames';
import { StatusBadge } from '@vanguard/StatusBadge/StatusBadge';
import { FontWeights } from '@vanguard/Text/Text';
import styles from './StatusPill.module.scss';

export type PillStatus = 'green' | 'amber' | 'red' | 'gray' | 'blue' | 'error';
export interface StatusPillProps {
  status?: PillStatus;
  children: string;
  className?: string;
  size?: 'xs' | 'sm';
  /** For tight tile rows: the 24px badge icon is dropped and a long status wraps inside the pill. */
  compact?: boolean;
  /** `false` for a status the caller did not write (a model's or a customer's words); the caller escapes it. Default: translated. */
  translate?: boolean;
  testId?: string;
}
const TONE = {
  green: 'success',
  amber: 'warning',
  red: 'danger',
  gray: 'neutral',
  blue: 'info',
  error: 'danger',
} as const;

/**
 * Vanguard StatusBadge on the state scales. `error` (e.g. an Ads publishing error) shares the
 * danger tone with `red` but keeps the badge icon, so a failure never reads as a mere red state.
 */
const StatusPill = (props: StatusPillProps) => {
  const { status = 'gray', children, className, size = 'xs', compact = false, translate = true, testId } = props;
  return (
    <span data-status={status} data-testid={testId} className={classNames(compact && styles.compact, className)}>
      <StatusBadge
        status={TONE[status]}
        text={children}
        translate={translate}
        // `big` is Vanguard's glowing hero status, not a pill; `sm` reads heavier instead.
        variant="small"
        fontWeight={size === 'sm' ? FontWeights.medium : FontWeights.regular}
        hideIcon={compact || status !== 'error'}
      />
    </span>
  );
};
export default StatusPill;
