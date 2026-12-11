import {
  ListPageCheckboxFilter,
  ListPageCheckboxFilterOption,
} from '@common/ListPage/ListPageFilters/ListPageCheckboxFilter';
import { ListPageFilter, ListPageFilterType } from '@common/ListPage/ListPageFilters/ListPageFilter';
import { ListPageRadioFilter } from '@common/ListPage/ListPageFilters/ListPageRadioFilter';
import { ListPageRangeFilter } from '@common/ListPage/ListPageFilters/ListPageRangeFilter';
import { ListPageSelectorFilter } from '@common/ListPage/ListPageFilters/ListPageSelectorFilter';
import { ListPageSwitchFilter } from '@common/ListPage/ListPageFilters/ListPageSwitchFilter';
import { useAppDispatch } from '@custom-hooks/use-app-dispatch';
import { getQueryParam, setQueryParam } from '@helpers/url-params';
import { CaseReducerActions } from '@reduxjs/toolkit';
import { useEffect } from 'react';
import { useSelector } from 'react-redux';

export type LinkBetweenQueryParamAndReduxState = {
  queryParam: string | null;
  queryValue?: number | string | null;
  reducerKey: string;
  items?: Array<ListPageFilter>;
};

export const useBindQueryParamsToReduxState = (reducer: any, slice: CaseReducerActions<any>) => {
  const reducerValue = useSelector(reducer) as any;
  const dispatch = useAppDispatch();

  const flattenObject = (obj: any, parentKey = ''): any =>
    Object.keys(obj).reduce((acc, key) => {
      const prefixedKey = parentKey ? `${parentKey}.${key}` : key;
      const value = obj[key];
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        return { ...acc, ...flattenObject(value, prefixedKey) };
      } else if (typeof value === 'boolean') {
        return { ...acc, [prefixedKey]: value ? 'true' : 'false' };
      } else if (typeof value === 'number') {
        return { ...acc, [prefixedKey]: value.toString() };
      } else {
        return { ...acc, [prefixedKey]: value };
      }
    }, {});

  useEffect(() => {
    const queryParamsFilters = getQueryParam('filters');

    // Parse the query string into a JavaScript object
    const params = new URLSearchParams(queryParamsFilters);
    const object = {};
    // @ts-ignore
    for (const [key, value] of params) {
      const keys = key.split('.');
      let nestedObject = object;
      for (let i = 0; i < keys.length - 1; i++) {
        //@ts-ignore
        nestedObject[keys[i]] = nestedObject[keys[i]] || {};
        //@ts-ignore
        nestedObject = nestedObject[keys[i]];
      }
      const parsedValue = /^\d+$/.test(value)
        ? parseInt(value, 10)
        : value === 'true'
          ? true
          : value === 'false'
            ? false
            : value === 'undefined'
              ? undefined
              : value === 'null'
                ? null
                : value;
      //@ts-ignore
      nestedObject[keys[keys.length - 1]] = parsedValue;
    }

    const setter: any = slice['setFilters'];
    if (setter) {
      if (Object.keys(object).length === 0) {
        // If URL param was blank, we need to initialize with default values from filters
        // This will be done by the setInitialDefaultValues action
        const initAction: any = slice['setInitialDefaultValues'];
        if (initAction) {
          dispatch(initAction());
        } else {
          dispatch(setter(object));
        }
      } else {
        dispatch(setter(object));
      }
    }
  }, []);

  useEffect(() => {
    const reducerFilters = reducerValue?.['filters'];

    const flattenedData = flattenObject(reducerFilters);
    const queryString = new URLSearchParams(flattenedData).toString();

    if (queryString) {
      setQueryParam('filters', queryString);
    }
  }, [reducerValue]);
};

export { convertStateFiltersToQueryParams } from '@common/ListPage/list-page-filters-query';
