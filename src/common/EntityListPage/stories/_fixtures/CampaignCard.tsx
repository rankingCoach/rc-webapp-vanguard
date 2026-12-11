import { ActionCardBody, ActionCardHeader } from '@vanguard/ActionCard';
import { ActionCard } from '@vanguard/ActionCard/ActionCard';
import { IconNames } from '@vanguard/Icon/IconNames';
import { IconButton } from '@vanguard/IconButton/IconButton';
import { Render } from '@vanguard/Render/Render';
import { Switch } from '@vanguard/Switch/Switch';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import { CampaignStatusBadge } from './CampaignStatusBadge';
import type { CampaignColumnsCtx } from './campaign.columns';
import type { MarketingCampaign } from './campaign.types';

const formatCurrency = (value: number, currency: string): string =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);

const formatNumber = (value: number): string => new Intl.NumberFormat().format(value);

const fieldLabelStyle: React.CSSProperties = { fontSize: 12, color: 'var(--fn-fg-light)' };

const Kpi = ({ label, value }: { label: string; value: string }) => (
  <div>
    <Text translate={false} style={fieldLabelStyle}>
      {label}
    </Text>
    <Text translate={false}>{value}</Text>
  </div>
);

export const CampaignCard = ({ item, ctx }: { item: MarketingCampaign; ctx: CampaignColumnsCtx }) => {
  const { onEdit, onDelete, onToggleFeatured, featuredOverrides } = ctx;
  const isFeatured = featuredOverrides[item.id] ?? item.isFeatured;

  return (
    <div data-campaign-card={item.id}>
      <ActionCard>
        <ActionCardHeader>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <Text translate={false} type={TextTypes.heading4}>
                {item.name}
              </Text>
              <Text translate={false} type={TextTypes.textHelp}>
                {item.channel} · {item.ownerName}
              </Text>
            </div>
            <CampaignStatusBadge status={item.status} />
          </div>
        </ActionCardHeader>

        <ActionCardBody>
          <Render if={!!item.previewImageUrl}>
            <img
              src={item.previewImageUrl ?? ''}
              alt=""
              style={{ width: '100%', height: 80, objectFit: 'cover', borderRadius: 4, marginBottom: 12 }}
            />
          </Render>
          <Render if={!item.previewImageUrl}>
            <div
              style={{
                width: '100%',
                height: 80,
                background: 'var(--fn-bg-surface)',
                borderRadius: 4,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 12,
              }}
            >
              <Text translate={false} type={TextTypes.textHelp}>
                No preview
              </Text>
            </div>
          </Render>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <Kpi label="Budget" value={formatCurrency(item.budget, item.currencyCode)} />
            <Kpi label="Spend" value={formatCurrency(item.spend, item.currencyCode)} />
            <Kpi label="Impressions" value={formatNumber(item.impressions)} />
            <Kpi label="CTR" value={`${(item.ctr * 100).toFixed(2)}%`} />
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: 12,
              paddingTop: 12,
              borderTop: '1px solid var(--fn-divider-gl)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Switch checked={isFeatured} onCheckedChange={(checked) => onToggleFeatured(item, checked)} />
              <Text translate={false} type={TextTypes.textHelp}>
                Featured
              </Text>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              <IconButton icon={IconNames.edit} isActive={false} message="Edit campaign" onClick={() => onEdit(item)} />
              <IconButton
                icon={IconNames.trash}
                isActive={false}
                message="Delete campaign"
                onClick={() => onDelete(item)}
              />
            </div>
          </div>
        </ActionCardBody>
      </ActionCard>
    </div>
  );
};
