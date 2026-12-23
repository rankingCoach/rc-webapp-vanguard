import { TEXT_INK } from '@helpers/text-ink';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Popover } from '@vanguard/Popover/Popover';
import { Slider } from '@vanguard/Slider/Slider';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';

import styles from './BudgetUsageSlider.module.scss';

export type BudgetRangeType = 'tooLow' | 'popular' | 'min_temporary_limit' | 'max_temporary_limit' | 'upgrade_limit' | 'other';

export interface BudgetUsageSegment {
  min: number;
  max: number;
  type?: BudgetRangeType;
  label?: string;
}

export interface BudgetUsageScale {
  min: number | null;
  max: number | null;
  marks?: { value: number; label: string }[];
  segments?: readonly BudgetUsageSegment[];
}

export interface BudgetUsageSliderProps {
  /** Undefined while loading. Null when the host cannot offer a budget range. */
  scale?: BudgetUsageScale | null;
  value: number;
  formatValue: (value: number) => string;
  onValueChange?: (value: number) => void;
  loadingLabel: string;
  unavailableLabel: string;
}

export const BudgetUsageSlider = ({
  scale, value, formatValue, onValueChange, loadingLabel, unavailableLabel,
}: BudgetUsageSliderProps) => {
  const min = scale?.min;
  const max = scale?.max;
  if (min == null || max == null || !Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
    return (
      <Text type={TextTypes.textHelp} className={styles.message} translate={false}>
        {scale === undefined ? loadingLabel : unavailableLabel}
      </Text>
    );
  }

  return (
    <ComponentContainer>
      <Text
        type={TextTypes.heading3}
        fontWeight={FontWeights.bold}
        color={TEXT_INK}
        className={styles.amount}
        testId="ga-budget-amount"
        textAlign="center"
        translate={false}
      >
        {formatValue(value)}
      </Text>
      <div className={styles.track}>
        {scale?.segments?.map(({ min: start, max: end, type, label }) => {
          if (!type || start < min || end > max || end <= start) return null;
          const striped = type !== 'tooLow' && type !== 'popular';
          const left = start === 0 ? 0 : 100 * (start - min) / (max - min);
          const width = start === 0 || end === 0 ? 0 : 100 * (end - start) / (max - min);
          const segment = (
            <div className={styles.paint}>
              <span className={styles.middle} />
              {striped && <span className={styles.stripe} data-budget-stripe="" />}
            </div>
          );
          return (
            <div
              key={`${type}:${start}:${end}`}
              className={styles.range}
              data-budget-range={type}
              style={{ left: `${left}%`, width: `${width}%` }}
            >
              <Popover
                interactive
                message={<div><Text color="var(--fn-fg-on-dark, inherit)">{label}</Text></div>}
              >
                {segment}
              </Popover>
            </div>
          );
        })}
        <Slider
          type="primary"
          value={value}
          min={min}
          max={max}
          marks={scale?.marks}
          externalControlled
          onValueChange={(next, details) => {
            if (typeof next === 'number' && details.reason !== 'imperative') onValueChange?.(next);
          }}
        />
      </div>
    </ComponentContainer>
  );
};
