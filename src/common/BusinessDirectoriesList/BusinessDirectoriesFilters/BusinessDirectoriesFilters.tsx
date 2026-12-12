import { alignItemsCenter, dFlex, dFlexColumn, flexWrap, gap0_5, gap3, mb1, mb6 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { CheckBox } from '@vanguard/CheckBox/CheckBox';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { BusinessDirectoriesFilterChip } from './BusinessDirectoriesFilterChip/BusinessDirectoriesFilterChip';
import { BusinessDirectoriesFilterSegment } from './BusinessDirectoriesFilterSegment/BusinessDirectoriesFilterSegment';
import styles from './BusinessDirectoriesFilters.module.scss';

export interface BusinessDirectoriesFilter {
  key: string;
  title: string;
  count: number;
  checked: boolean;
}

interface Props {
  filters: readonly BusinessDirectoriesFilter[];
  directoriesCount?: number;
  layout: 'panel' | 'cards';
  phoneLayout: boolean;
  onFilterToggle?: (key: string, checked: boolean) => void;
  onSelectFilter?: (key?: string) => void;
}

export function BusinessDirectoriesFilters({
  filters,
  directoriesCount,
  layout,
  phoneLayout,
  onFilterToggle,
  onSelectFilter,
}: Props) {
  if (!directoriesCount) return null;
  if (phoneLayout) {
    return (
      <BusinessDirectoriesFilterSegment
        filters={filters}
        directoriesCount={directoriesCount}
        onSelectFilter={onSelectFilter}
      />
    );
  }

  const available = filters.filter(({ count }) => count > 0);
  if (layout === 'cards') {
    return (
      <div className={styles.chips} data-testid="BusinessDirectoriesFilters_Chips">
        {available.map(({ key, title, count, checked }) => (
          <BusinessDirectoriesFilterChip
            key={key}
            title={title}
            count={count}
            isSelected={checked}
            countTone={key === 'incomplete' || key === 'unpublishedChanges' ? 'warning' : 'neutral'}
            onToggle={() => onFilterToggle?.(key, !checked)}
            testId={`BusinessDirectoriesFilters_Chip_${key}`}
          />
        ))}
      </div>
    );
  }

  return (
    <ComponentContainer className={classNames(dFlexColumn, mb6)}>
      <div className={mb1}>
        <Text textTight fontWeight={FontWeights.medium} replacements={{ directories_count: directoriesCount }}>
          Filter %directories_count% listings
        </Text>
      </div>
      <div className={classNames(dFlex, flexWrap, gap3)}>
        {available.map(({ key, title, count, checked }) => (
          <CheckBox
            key={key}
            checked={checked}
            onCheckedChange={(next) => onFilterToggle?.(key, next)}
            label={
              <div className={classNames(dFlex, alignItemsCenter, gap0_5)}>
                <Text color="--fn-fg-light" textTight>
                  {title}
                </Text>
                <Text
                  color="--fn-fg-light"
                  type={TextTypes.textCaption}
                  className={styles.numberIndicator}
                  translate={false}
                >
                  {count}
                </Text>
              </div>
            }
          />
        ))}
      </div>
    </ComponentContainer>
  );
}
