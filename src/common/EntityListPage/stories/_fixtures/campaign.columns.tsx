import styles from './StatusSearchCell.module.scss';
import { IconNames } from '@vanguard/Icon/IconNames';
import { IconButton } from '@vanguard/IconButton/IconButton';
import { ProgressBar } from '@vanguard/ProgressBar/ProgressBar';
import { Select } from '@vanguard/Select/Select';
import { Switch } from '@vanguard/Switch/Switch';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import type { ColumnDef, SearchCellProps } from '../../types';
import { CampaignStatusBadge } from './CampaignStatusBadge';
import type { MarketingCampaign } from './campaign.types';

export type CampaignColumnsCtx = {
  onEdit: (c: MarketingCampaign) => void;
  onDelete: (c: MarketingCampaign) => void;
  onToggleFeatured: (c: MarketingCampaign, next: boolean) => void;
  featuredOverrides: Record<number, boolean>;
};

const STATUS_OPTIONS = [
  { key: 'any', value: '', title: 'Any status' },
  { key: 'active', value: 'ACTIVE', title: 'Active' },
  { key: 'paused', value: 'PAUSED', title: 'Paused' },
  { key: 'draft', value: 'DRAFT', title: 'Draft' },
  { key: 'archived', value: 'ARCHIVED', title: 'Archived' },
  { key: 'error', value: 'ERROR', title: 'Error' },
];

export const StatusSearchCell = ({ value, onChange }: SearchCellProps) => (
  <Select
    label={false}
    value={value}
    options={STATUS_OPTIONS}
    className={styles.compactSelect}
    onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(String(e.target.value))}
  />
);

const CHANNEL_TO_BADGE: Record<MarketingCampaign['channel'], 'success' | 'warning' | 'neutral' | 'info'> = {
  google: 'info',
  facebook: 'info',
  instagram: 'warning',
  linkedin: 'info',
  tiktok: 'neutral',
  x: 'neutral',
};

const ChannelChip = ({ channel }: { channel: MarketingCampaign['channel'] }) => (
  <CampaignChannelBadge channel={channel} />
);

const CampaignChannelBadge = ({ channel }: { channel: MarketingCampaign['channel'] }) => {
  const tone = CHANNEL_TO_BADGE[channel];
  return (
    <Text translate={false} type={TextTypes.textHelp}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textTransform: 'capitalize' }}>
        <span
          aria-hidden="true"
          style={{
            display: 'inline-block',
            width: 8,
            height: 8,
            borderRadius: '50%',
            background:
              tone === 'success'
                ? 'var(--fn-success)'
                : tone === 'warning'
                  ? 'var(--fn-warning)'
                  : tone === 'info'
                    ? 'var(--fn-info)'
                    : 'var(--fn-fg-light)',
          }}
        />
        {channel}
      </span>
    </Text>
  );
};

const formatCurrency = (value: number, currency: string): string =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);

const BudgetUtilization = ({ c }: { c: MarketingCampaign }) => {
  const ratio = c.budget > 0 ? Math.min(1, c.spend / c.budget) : 0;
  const pct = Math.round(ratio * 100);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, minWidth: 96 }}>
      <Text translate={false}>{formatCurrency(c.spend, c.currencyCode)}</Text>
      <ProgressBar progressValue={pct} width="80px" height="4px" />
    </div>
  );
};

export const buildCampaignColumns = (ctx: CampaignColumnsCtx): ColumnDef<MarketingCampaign>[] => {
  const { onEdit, onDelete, onToggleFeatured, featuredOverrides } = ctx;
  return [
    {
      key: 'previewImageUrl',
      header: '',
      type: 'image',
      width: '64px',
      imageSize: { width: 56, height: 36 },
    },
    {
      key: 'name',
      header: 'Name',
      type: 'custom',
      width: '200px',
      sortable: true,
      searchable: true,
      searchPlaceholder: 'Search by name...',
      render: (c) => <Text translate={false}>{c.name}</Text>,
    },
    {
      key: 'channel',
      header: 'Channel',
      type: 'custom',
      width: '100px',
      searchable: true,
      render: (c) => <ChannelChip channel={c.channel} />,
    },
    {
      key: 'status',
      header: 'Status',
      type: 'custom',
      width: '120px',
      searchable: true,
      searchOperator: 'eq',
      similaritySearch: false,
      SearchCell: StatusSearchCell,
      render: (c) => <CampaignStatusBadge status={c.status} />,
    },
    {
      key: 'budget',
      header: 'Budget',
      type: 'currency',
      width: '100px',
      sortable: true,
      align: 'right',
      currencyCode: 'EUR',
    },
    {
      key: 'spend',
      header: 'Spend',
      type: 'custom',
      width: '120px',
      sortable: true,
      align: 'right',
      render: (c) => <BudgetUtilization c={c} />,
    },
    {
      key: 'impressions',
      header: 'Impressions',
      type: 'number',
      width: '100px',
      sortable: true,
      align: 'right',
    },
    {
      key: 'ctr',
      header: 'CTR',
      type: 'custom',
      width: '70px',
      sortable: true,
      align: 'right',
      render: (c) => (
        <Text translate={false} type={TextTypes.textHelp}>
          {(c.ctr * 100).toFixed(2)}%
        </Text>
      ),
    },
    {
      key: 'isFeatured',
      header: 'Featured',
      type: 'custom',
      width: '80px',
      align: 'center',
      render: (c) => {
        const isOn = featuredOverrides[c.id] ?? c.isFeatured;
        return <Switch checked={isOn} onCheckedChange={(checked) => onToggleFeatured(c, checked)} />;
      },
    },
    {
      key: 'updatedAt',
      header: 'Updated',
      type: 'date',
      width: '100px',
      sortable: true,
      align: 'center',
    },
    {
      key: 'actions',
      header: 'Actions',
      type: 'actions',
      width: '80px',
      align: 'center',
      render: (c) => (
        <>
          <IconButton icon={IconNames.edit} isActive={false} message="Edit campaign" onClick={() => onEdit(c)} />
          <IconButton icon={IconNames.trash} isActive={false} message="Delete campaign" onClick={() => onDelete(c)} />
        </>
      ),
    },
  ];
};
