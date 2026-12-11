import styles from './ListPageSwitchGroup.module.scss';
import type { ListPageListBinding } from '@common/ListPage/ListPage';
import {
  ListPageCheckboxFilter,
  ListPageCheckboxFilterOption,
} from '@common/ListPage/ListPageFilters/ListPageCheckboxFilter';
import {
  ListPageSwitchFilter,
  ListPageSwitchFilterOption,
} from '@common/ListPage/ListPageFilters/ListPageSwitchFilter';
import { alignItemsCenter, dFlex, gap1_5, mr3, mt2, pl1 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { CheckBox } from '@vanguard/CheckBox/CheckBox';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Render } from '@vanguard/Render/Render';
import { Switch } from '@vanguard/Switch/Switch';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

export interface ListPageSwitchGroupProps extends ListPageListBinding {
  filter: ListPageSwitchFilter;
  skipSetFiltersModified?: boolean;
}

export const ListPageSwitchGroup = (props: ListPageSwitchGroupProps) => {
  const { filter, listState, listActions, skipSetFiltersModified = false } = props;
  const reducerValue = (listState ?? {}) as any;

  const handleFilterChanges = (option: ListPageSwitchFilterOption, value: boolean) => {
    listActions?.setFilter(`${filter.queryParam}.${option.name}`, value);

    // Set filters as modified when a switch is toggled
    if (listActions && !skipSetFiltersModified) {
      listActions.setFiltersModified(true);
    }
  };

  if (filter.hidden) {
    return null;
  }

  const isDisabledInternal =
    typeof filter.disabled === 'boolean'
      ? filter.disabled
      : filter.disabled && filter.disabled(reducerValue?.['filters']);

  return (
    <div className={classNames(styles.labelAndCheckboxes, mt2)}>
      <Text type={TextTypes.text} fontWeight={FontWeights.bold}>
        {filter.name}
      </Text>
      <div className={styles.checkboxes}>
        {filter.options.map((option, index: number) => {
          const value = reducerValue?.['filters']?.[filter.queryParam]?.[option.name];
          const isDisabled =
            isDisabledInternal || (option.elementsCount === 0 && !value) || reducerValue?.['itemsRequestLoading'];

          return (
            <Switch
              disabled={isDisabled}
              // biome-ignore lint/suspicious/noArrayIndexKey: rc-webapp's keys; the list is static per filter
              key={index}
              className={mr3}
              checked={value ?? false}
              onCheckedChange={(checked) => {
                handleFilterChanges(option, checked);
              }}
            >
              <div className={classNames(dFlex, alignItemsCenter, gap1_5, pl1)}>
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
            </Switch>
          );
        })}
      </div>
    </div>
  );
};
