import styles from './ListPageSelector.module.scss';
import type { ListPageListBinding } from '@common/ListPage/ListPage';
import { ListPageSelectorFilter } from '@common/ListPage/ListPageFilters/ListPageSelectorFilter';
import { Select, SelectOptionProp } from '@vanguard/Select/Select';
import { useEffect, useState } from 'react';

export interface ListPageSelectorProps extends ListPageListBinding {
  filter?: ListPageSelectorFilter<any>;
}

export const ListPageSelector = (props: ListPageSelectorProps) => {
  const { filter, listState, listActions } = props;
  const reducerValue = (listState ?? {}) as any;

  const [value, setValue] = useState<string>('');

  const handleSelectorChange = (nextValue: string | number) => {
    if (!filter) return;
    const newVal = String(nextValue);
    setValue(newVal);
    listActions?.setFilter(filter.queryParam, newVal);
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: rc-webapp's deps, pinned by _ListPage.characterization.spec.tsx
  useEffect(() => {
    if (!filter) return;

    const storeValue = reducerValue.filters?.[filter.queryParam] ?? '';
    if (!storeValue && filter.options.length > 0) {
      const defaultVal = filter.options[0].value;
      setValue(String(defaultVal));
      listActions?.setFilter(filter.queryParam, defaultVal);
    } else {
      setValue(String(storeValue));
    }
  }, [filter, reducerValue.filters]);

  if (!filter) {
    return null;
  }

  const mappedOptions: SelectOptionProp[] = filter.options.map((opt, i) => ({
    key: i,
    title: opt.title,
    value: String(opt.value),
  }));

  return (
    <div className={styles.selector} key={value}>
      <Select
        onValueChange={handleSelectorChange}
        options={mappedOptions}
        value={value}
        required={true}
        label={filter?.name}
        labelType={'outer'}
        disabled={reducerValue?.['itemsRequestLoading']}
      />
    </div>
  );
};
