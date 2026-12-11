import type { StoryObj } from '@storybook/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { expect, fn, waitFor } from 'storybook/test';
import { EntityListPage } from '../EntityListPage';
import type { EntityListConfig, EntityListPageProps } from '../types';
import { CampaignCard } from './_fixtures/CampaignCard';
import { CampaignCardSkeleton } from './_fixtures/CampaignCardSkeleton';
import { buildCampaignColumns, type CampaignColumnsCtx } from './_fixtures/campaign.columns';
import type { MarketingCampaign } from './_fixtures/campaign.types';
import { type MockQueryControls, resetMockQueryControls, setMockQueryControls } from './_fixtures/mockQueryControls';
import { type MockQueryResponse, makeUseMockCampaignsQuery } from './_fixtures/useMockCampaignsQuery';

type MockHook = ReturnType<typeof makeUseMockCampaignsQuery>;

export type Story = StoryObj<typeof EntityListPage>;

const SEARCH_FIELDS = [{ field: 'name' }, { field: 'description' }] as const;
const SORT_OPTIONS = [
  { key: 'name', label: 'Name' },
  { key: 'budget', label: 'Budget' },
  { key: 'updatedAt', label: 'Last updated' },
];

const extractCampaigns = (data: MockQueryResponse): MarketingCampaign[] => data.campaigns;
const getCampaignKey = (item: MarketingCampaign): string => String(item.id);

export interface StoryHostProps {
  controlsKey: string;
  controls: Partial<MockQueryControls>;
  configOverrides?: Partial<EntityListConfig<MockHook, MarketingCampaign>>;
  pageProps?: Partial<EntityListPageProps<MockHook, MarketingCampaign>>;
  withGridCard?: boolean;
}

export const StoryHost = (props: StoryHostProps) => {
  const { controlsKey, controls, configOverrides, pageProps, withGridCard = true } = props;
  const [featuredOverrides, setFeaturedOverrides] = useState<Record<number, boolean>>({});

  const initialized = useRef(false);
  if (!initialized.current) {
    resetMockQueryControls(controlsKey);
    setMockQueryControls(controlsKey, controls);
    try {
      window.localStorage.removeItem(`entityList.${controlsKey}.filters`);
      window.localStorage.removeItem(`entityList.${controlsKey}.layout`);
    } catch {
      // ignore
    }
    initialized.current = true;
  }

  useEffect(() => {
    setMockQueryControls(controlsKey, controls);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controlsKey, JSON.stringify({ ...controls, dataset: controls.dataset?.length ?? 0 })]);

  useEffect(() => {
    return () => {
      resetMockQueryControls(controlsKey);
    };
  }, [controlsKey]);

  const useHook = useMemo(() => makeUseMockCampaignsQuery(controlsKey), [controlsKey]);

  const onEditRef = useRef(fn());
  const onDeleteRef = useRef(fn());
  const onEdit = useCallback((c: MarketingCampaign) => onEditRef.current(c), []);
  const onDelete = useCallback((c: MarketingCampaign) => onDeleteRef.current(c), []);
  const onToggleFeatured = useCallback(
    (c: MarketingCampaign, next: boolean) => setFeaturedOverrides((m) => ({ ...m, [c.id]: next })),
    [],
  );

  const columnsCtx: CampaignColumnsCtx = useMemo(
    () => ({ onEdit, onDelete, onToggleFeatured, featuredOverrides }),
    [onEdit, onDelete, onToggleFeatured, featuredOverrides],
  );

  const columns = useMemo(() => buildCampaignColumns(columnsCtx), [columnsCtx]);

  const GridCardBound = useMemo(() => {
    if (!withGridCard) return undefined;
    // biome-ignore lint/correctness/noComponentHookFactories: memoised grid card bound to story context, as in rc-webapp
    const Bound = (p: { item: MarketingCampaign }) => <CampaignCard item={p.item} ctx={columnsCtx} />;
    return Bound;
  }, [withGridCard, columnsCtx]);

  const config = useMemo<EntityListConfig<MockHook, MarketingCampaign>>(
    () => ({
      id: controlsKey,
      useListQuery: useHook,
      extractItems: extractCampaigns,
      getItemKey: getCampaignKey,
      searchFields: [...SEARCH_FIELDS],
      sortOptions: SORT_OPTIONS,
      defaultSort: { key: 'updatedAt', direction: 'desc' },
      pageSize: 50,
      columns,
      gridCard: GridCardBound,
      gridCardSkeleton: GridCardBound ? CampaignCardSkeleton : undefined,
      ...configOverrides,
    }),
    [controlsKey, useHook, columns, GridCardBound, configOverrides],
  );

  return (
    <EntityListPage
      config={config}
      title="Marketing Campaigns"
      searchPlaceholder="Search marketing campaigns"
      description="Demonstrative data — not connected to a real backend."
      emptyState={{
        noItemsMessage: 'No campaigns yet.',
        noResultsMessage: 'No campaigns match your search.',
      }}
      {...pageProps}
    />
  );
};

export const TYPE_DEBOUNCE_MS = 500;

export const waitForRows = async (
  canvas: ReturnType<typeof import('storybook/test').within>,
  minCount = 1,
  timeout = 2500,
) => {
  await waitFor(
    async () => {
      const rows = canvas.queryAllByText(/#\d+/);
      expect(rows.length).toBeGreaterThanOrEqual(minCount);
    },
    { timeout },
  );
};

export const waitForRowAbsent = async (
  canvas: ReturnType<typeof import('storybook/test').within>,
  text: RegExp | string,
  timeout = 1500,
) => {
  await waitFor(
    async () => {
      expect(canvas.queryByText(text)).not.toBeInTheDocument();
    },
    { timeout },
  );
};
