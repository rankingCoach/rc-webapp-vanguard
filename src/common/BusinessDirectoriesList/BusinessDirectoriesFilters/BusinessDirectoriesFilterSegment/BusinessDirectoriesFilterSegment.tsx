import { FontWeights, Text } from '@vanguard/Text/Text';
import { TabCount } from '@common/TabCount/TabCount';
import { classNames } from '@helpers/classNames';
import type { BusinessDirectoriesFilter } from '../BusinessDirectoriesFilters';
import styles from './BusinessDirectoriesFilterSegment.module.scss';

/** The statuses that need the customer: listed first, their counts in the warning tone. */
const PROBLEM_FILTER_KEYS = ['notListed', 'noAccess', 'incomplete', 'unpublishedChanges'];
/** "Action required" never has entries (no directory gets that status): it stays out. */
const HIDDEN_FILTER_KEYS = ['unpublishedChanges'];

/**
 * The directory filter of the phone (SWP-22, GST-82): a glass segment, one choice at a time: "All" plus every status
 * that has entries, problems first; the track scrolls sideways when it does not fit. A combination set at a larger
 * width selects no option.
 */
export const BusinessDirectoriesFilterSegment = ({
  filters,
  directoriesCount,
  onSelectFilter,
}: {
  filters: readonly BusinessDirectoriesFilter[];
  directoriesCount: number;
  onSelectFilter?: (key?: string) => void;
}) => {
  const available = filters
    .filter(({ key, count }) => count > 0 && !HIDDEN_FILTER_KEYS.includes(key))
    .sort((a, b) => Number(PROBLEM_FILTER_KEYS.includes(b.key)) - Number(PROBLEM_FILTER_KEYS.includes(a.key)));
  const checked = filters.filter((filter) => filter.checked);
  const selectedKey = checked.length === 1 ? checked[0].key : undefined;
  const isAllSelected = checked.length === 0;

  return (
    <div className={styles.track} role={'radiogroup'} data-testid={'directories-filter-segment'}>
      <button
        type={'button'}
        role={'radio'}
        aria-checked={isAllSelected}
        className={classNames(styles.option, isAllSelected && styles.selected)}
        data-testid={'directories-filter-all'}
        onClick={() => onSelectFilter?.()}
      >
        <Text fontWeight={FontWeights.bold} color="inherit" textWrap="no-wrap">
          {'All'}
        </Text>
        <TabCount count={directoriesCount ?? 0} />
      </button>
      {available.map(({ key, title, count }) => (
        <button
          key={key}
          type={'button'}
          role={'radio'}
          aria-checked={selectedKey === key}
          className={classNames(styles.option, selectedKey === key && styles.selected)}
          data-testid={`directories-filter-${key}`}
          onClick={() => onSelectFilter?.(key)}
        >
          <Text fontWeight={FontWeights.bold} color="inherit" textWrap="no-wrap">
            {title}
          </Text>
          <TabCount count={count} tone={PROBLEM_FILTER_KEYS.includes(key) ? 'warn' : 'neutral'} />
        </button>
      ))}
    </div>
  );
};
