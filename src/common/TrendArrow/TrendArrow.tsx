import styles from './TrendArrow.module.scss';
import { classNames } from '@helpers/classNames';
import { Skeleton } from '@vanguard/Skeleton/Skeleton';
import { Text } from '@vanguard/Text/Text';
import { TrendIndicator, TrendDelta as VanguardTrendDelta } from '@vanguard/TrendIndicator/TrendIndicator';

export interface TrendArrowProps {
  current: number | null;
  previous: number | null | undefined;
  size?: number;
  higherIsBetter?: boolean;
  className?: string;
  loading?: boolean;
  testId?: string;
}
export interface TrendDeltaProps extends TrendArrowProps {
  format?: (magnitude: number) => string;
  showValue?: boolean;
}
// Ado treats changes within 5% of the baseline as stable.
const TREND_THRESHOLD = 0.05;
const hasBaseline = (previous?: number | null): previous is number =>
  previous !== null && previous !== undefined && !Number.isNaN(previous);

const getTrend = (current: number, previous: number) => {
  if (previous === 0) return current > 0 ? 'up' : current < 0 ? 'down' : 'stable';
  const ratio = current / previous;
  if (ratio > 1 + TREND_THRESHOLD) return 'up';
  if (ratio < 1 - TREND_THRESHOLD) return 'down';
  return 'stable';
};

const formatK = (n: number): string => {
  if (Math.abs(n) >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (Math.abs(n) >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(n);
};

const Trend = (props: TrendDeltaProps & { delta?: boolean }) => {
  const {
    current,
    previous,
    size = 12,
    higherIsBetter = true,
    className,
    loading,
    testId,
    delta = false,
    showValue = true,
    format,
  } = props;
  if (loading)
    return (
      <span className={classNames(styles.trend, className)}>
        <Skeleton
          className={styles.placeholder}
          width={size}
          height={size}
          borderRadius="999px"
          testId="widget-placeholder"
        />
        {delta && showValue && (
          <Skeleton
            className={styles.placeholder}
            width="1.9em"
            height="0.8em"
            borderRadius="999px"
            testId="widget-placeholder"
          />
        )}
      </span>
    );
  if (current == null || !hasBaseline(previous)) return null;
  const direction = getTrend(current, previous);
  const stable = direction === 'stable';
  // The glyph encodes goodness (Vanguard TrendIndicator): a falling rank draws a green up-arrow.
  // The label names the outcome in outcome words; "Increased"/"Decreased" would lie for lower-is-better metrics.
  const improved = higherIsBetter ? direction === 'up' : direction === 'down';
  const label = stable ? 'Unchanged' : improved ? 'Improved' : 'Worsened';
  const trendProps = { current, previous: stable ? current : previous, size, higherIsBetter };
  return (
    <span data-trend={delta ? 'delta' : 'arrow'} data-testid={testId} className={classNames(styles.trend, className)}>
      <span className={styles.srOnly}>
        <Text display="inline">{label}</Text>
      </span>
      {delta ? (
        <VanguardTrendDelta
          {...trendProps}
          showValue={showValue}
          format={format ?? ((n) => formatK(Math.round(n * 10) / 10))}
        />
      ) : (
        <TrendIndicator {...trendProps} />
      )}
    </span>
  );
};
export const TrendArrow = (props: TrendArrowProps) => <Trend {...props} />;
export const TrendDelta = (props: TrendDeltaProps) => <Trend {...props} delta />;
export default TrendArrow;
