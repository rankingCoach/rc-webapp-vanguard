import styles from './ListPageRadioGroup.module.scss';
import type { ListPageListBinding } from '@common/ListPage/ListPage';
import { ListPageRadioFilter, ListPageRadioFilterOption } from '@common/ListPage/ListPageFilters/ListPageRadioFilter';
import { useFilterDisabledState } from '@custom-hooks/useFilterDisabledState';
import { mt2 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { RadioData } from '@vanguard/RadioButton/RadioButton';
import { RadioButtonGroup } from '@vanguard/RadioButtonGroup/RadioButtonGroup';
import { Render } from '@vanguard/Render/Render';
import React, { useEffect } from 'react';

// undefined makes RadioButtonGroup uncontrolled; null can be a real option.
const noSelection = Symbol('unset ListPage radio filter');

export interface ListPageRadioGroupProps<ValueType = string> extends ListPageListBinding {
  filter: ListPageRadioFilter<ValueType>;
  skipSetFiltersModified?: boolean;
}

export const ListPageRadioGroup = <ValueType,>(props: ListPageRadioGroupProps<ValueType>) => {
  const { filter, listState: reducerValue, listActions, skipSetFiltersModified = false } = props;
  const filtersState = reducerValue?.['filters'];
  const isLoading = reducerValue?.['itemsRequestLoading'];

  const isDisabledInternal = useFilterDisabledState(filter.disabled, filtersState, isLoading);

  const handleFilterChange = (value: ValueType) => {
    // Determine the value to store based on serializeToQuery
    const valueToStore = typeof filter.serializeToQuery === 'string' ? filter.serializeToQuery : value;

    // If serializeToQuery is not false, update the store
    if (filter.serializeToQuery !== false) {
      listActions?.setFilter(filter.queryParam, valueToStore);
    }

    // Set filters as modified when a radio option is selected
    if (listActions && !skipSetFiltersModified) {
      listActions.setFiltersModified(true);
    }
  };

  // Apply initial selection when the component mounts
  useEffect(() => {
    // Only apply initial selection if:
    // 1. initialSelection is defined
    // 2. There's no existing value in the store
    // 3. serializeToQuery is not false
    if (
      filter.initialSelection !== undefined &&
      !reducerValue?.['filters']?.[filter.queryParam] &&
      filter.serializeToQuery !== false
    ) {
      const valueToStore =
        typeof filter.serializeToQuery === 'string' ? filter.serializeToQuery : filter.initialSelection;

      listActions?.setFilter(filter.queryParam, valueToStore);

      // Set filters as modified when initialSelection is applied
      if (listActions && !skipSetFiltersModified) {
        listActions.setFiltersModified(true);
      }
    }
  }, [
    listActions,
    filter.initialSelection,
    filter.queryParam,
    filter.serializeToQuery,
    reducerValue?.['filters'],
    skipSetFiltersModified,
  ]);

  if (filter.hidden) {
    return null;
  }

  const radioOptions: Array<RadioData<ValueType>> = filter.options.map((option) => {
    const elemCount = option.elementsCount !== undefined ? ` (${option.elementsCount})` : '';

    return {
      value: option.value,
      labelText: option.labelText + elemCount,
      disabled: isDisabledInternal || option.elementsCount === 0 || option.disabled,
      replacements: option.replacements,
      infoText: option.infoText,
      children: option.children,
    };
  });

  const currentValue = reducerValue?.['filters']?.[filter.queryParam] || filter.defaultValue;

  return (
    <Render if={!filter.hidden}>
      <div className={classNames(styles.radioGroupContainer, mt2)}>
        <RadioButtonGroup<ValueType | typeof noSelection>
          name={filter.queryParam}
          groupLabel={filter.name}
          options={radioOptions}
          value={currentValue === undefined ? noSelection : currentValue}
          onValueChange={(value) => {
            if (value !== noSelection) handleFilterChange(value);
          }}
          direction="row"
        />
      </div>
    </Render>
  );
};
