import { useCallback, useEffect, useRef, useState } from 'react';
import type { UseQueryResult } from '../../types';
import type { MarketingCampaign } from './campaign.types';
import { getMockQueryControls, type MockQueryControls, setMockQueryControls } from './mockQueryControls';
import { evalFilter, parseFilter, parseOrderBy } from './odata-eval';

export type MockQueryArgs = { filters?: string; orderBy?: string; top?: number; skip?: number };
export type MockQueryResponse = { campaigns: MarketingCampaign[] };

const decideError = (ctl: MockQueryControls, callIndex: number, skip: number): boolean => {
  switch (ctl.errorMode) {
    case 'off':
      return false;
    case 'all-pages':
      return true;
    case 'first-page':
      return skip === 0;
    case 'next-page-only':
      return skip > 0;
    case 'first-fetch-then-recover':
      return callIndex === 1;
    default:
      return false;
  }
};

const compareBy = (a: MarketingCampaign, b: MarketingCampaign, key: string, direction: 'asc' | 'desc'): number => {
  const av = (a as unknown as Record<string, unknown>)[key];
  const bv = (b as unknown as Record<string, unknown>)[key];
  let cmp = 0;
  if (typeof av === 'number' && typeof bv === 'number') {
    cmp = av - bv;
  } else if (av == null && bv == null) {
    cmp = 0;
  } else if (av == null) {
    cmp = -1;
  } else if (bv == null) {
    cmp = 1;
  } else {
    cmp = String(av).localeCompare(String(bv));
  }
  return direction === 'desc' ? -cmp : cmp;
};

export const applyQuery = (dataset: MarketingCampaign[], args: MockQueryArgs): MarketingCampaign[] => {
  const ast = parseFilter(args.filters);
  const filtered = ast ? dataset.filter((item) => evalFilter(ast, item)) : dataset.slice();
  const order = parseOrderBy(args.orderBy);
  if (order) {
    filtered.sort((a, b) => {
      const primary = compareBy(a, b, order.key, order.direction);
      if (primary !== 0) return primary;
      return a.id - b.id;
    });
  }
  const skip = args.skip ?? 0;
  const top = args.top ?? 50;
  return filtered.slice(skip, skip + top);
};

export const makeUseMockCampaignsQuery = (controlsKey: string) => {
  // biome-ignore lint/correctness/noComponentHookFactories: one mock query hook per story key, as in rc-webapp
  const useHook = (args: MockQueryArgs, options?: { skip?: boolean }): UseQueryResult<MockQueryResponse> => {
    const [data, setData] = useState<MockQueryResponse | undefined>(undefined);
    const [isFetching, setIsFetching] = useState(!options?.skip);
    const [hasLoaded, setHasLoaded] = useState(false);
    const [error, setError] = useState<unknown>(undefined);
    const argsKey = JSON.stringify(args);
    const genRef = useRef(0);
    const mountedRef = useRef(true);

    useEffect(() => {
      mountedRef.current = true;
      return () => {
        mountedRef.current = false;
      };
    }, []);

    const fetchPage = useCallback(() => {
      const ctl = getMockQueryControls(controlsKey);
      const callIndex = ctl.callCount + 1;
      setMockQueryControls(controlsKey, { callCount: callIndex });

      const gen = ++genRef.current;
      setIsFetching(true);
      setError(undefined);

      const shouldError = decideError(ctl, callIndex, args.skip ?? 0);

      const timer = setTimeout(() => {
        if (gen !== genRef.current || !mountedRef.current) return;
        if (shouldError) {
          setError(new Error('Mock query: simulated failure'));
          setIsFetching(false);
          setHasLoaded(true);
          return;
        }
        const ctlNow = getMockQueryControls(controlsKey);
        const page = applyQuery(ctlNow.dataset, args);
        setData({ campaigns: page });
        setIsFetching(false);
        setHasLoaded(true);
      }, ctl.latencyMs);

      return () => {
        genRef.current += 1;
        clearTimeout(timer);
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [argsKey]);

    useEffect(() => {
      if (options?.skip) {
        setIsFetching(false);
        return;
      }
      const teardown = fetchPage();
      return teardown;
    }, [argsKey, options?.skip, fetchPage]);

    return {
      data,
      isLoading: !hasLoaded && !options?.skip,
      isFetching,
      isError: !!error,
      error,
      refetch: fetchPage,
    };
  };

  return useHook;
};
