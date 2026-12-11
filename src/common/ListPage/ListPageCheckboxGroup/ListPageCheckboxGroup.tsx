import styles from './ListPageCheckboxGroup.module.scss';
import type { ListPageListBinding } from '@common/ListPage/ListPage';
import {
  ListPageCheckboxFilter,
  ListPageCheckboxFilterOption,
} from '@common/ListPage/ListPageFilters/ListPageCheckboxFilter';
import { useFilterDisabledState } from '@custom-hooks/useFilterDisabledState';
import { alignItemsCenter, dFlex, gap1_5, mr3, mt2 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { CheckBox } from '@vanguard/CheckBox/CheckBox';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

export interface ListPageCheckboxGroupProps<T> extends ListPageListBinding {
  filter: ListPageCheckboxFilter<T>;
  skipSetFiltersModified?: boolean;
}

export const ListPageCheckboxGroup = <T,>(props: ListPageCheckboxGroupProps<T>) => {
  const { filter, listState, listActions, skipSetFiltersModified = false } = props;
  const reducerValue = (listState ?? {}) as any;
  const filtersState = reducerValue?.['filters'];
  const isLoading = reducerValue?.['itemsRequestLoading'];

  const isDisabledInternal = useFilterDisabledState(filter.disabled, filtersState, isLoading);

  const handleFilterChanges = (option: ListPageCheckboxFilterOption<T>, value: boolean) => {
    listActions?.setFilter(`${filter.queryParam}.${option.name}`, value);

    // Set filters as modified when a checkbox is toggled
    if (listActions && !skipSetFiltersModified) {
      listActions.setFiltersModified(true);
    }
  };

  if (filter.hidden) {
    return null;
  }

  return (
    <div className={classNames(styles.labelAndCheckboxes, mt2)}>
      <Text type={TextTypes.text} fontWeight={FontWeights.bold}>
        {filter.name}
      </Text>
      <div className={styles.checkboxes}>
        {filter.options.map((option, index: number) => {
          // Get the stored value from Redux state
          const stateValue = filtersState?.[filter.queryParam]?.[option.name];

          // Determine checked state: prioritize option.checked property if defined
          let isChecked = stateValue;

          // If option has a checked property, use it to determine the checked state
          if (option.checked !== undefined) {
            isChecked = typeof option.checked === 'boolean' ? option.checked : option.checked(filtersState);
          }

          // Check if the individual option is disabled
          const isOptionDisabled =
            typeof option.disabled === 'boolean' ? option.disabled : option.disabled && option.disabled(filtersState);

          const isDisabled = isDisabledInternal || isOptionDisabled || (option.elementsCount === 0 && !isChecked);
          const isHidden =
            typeof option.hidden === 'boolean' ? option.hidden : option.hidden && option.hidden(filtersState);

          if (isHidden) {
            return null;
          }

          return (
            <CheckBox
              disabled={isDisabled}
              // biome-ignore lint/suspicious/noArrayIndexKey: rc-webapp's keys; the list is static per filter
              key={index}
              className={mr3}
              checked={isChecked}
              onChange={(e) => {
                handleFilterChanges(option, e.currentTarget.checked);
              }}
              label={
                <div className={classNames(dFlex, alignItemsCenter, gap1_5)}>
                  <Text
                    color={'--fn-fg-light'}
                    textTight={true}
                    replacements={option.replacements}
                    context={option.translationContext ?? 'one'}
                  >
                    {option.labelText}
                  </Text>
                  <Render if={option.elementsCount !== undefined}>
                    <Text
                      color={'--fn-fg-light'}
                      type={TextTypes.textCaption}
                      className={styles.checkbox}
                      translate={false}
                    >
                      {option.elementsCount}
                    </Text>
                  </Render>
                </div>
              }
            />
          );
        })}
      </div>
    </div>
  );
};
