import type { CampaignChannel, CampaignStatus, MarketingCampaign } from './campaign.types';

const COUNT = 240;

const CHANNELS: CampaignChannel[] = ['google', 'facebook', 'instagram', 'linkedin', 'tiktok', 'x'];
const STATUSES: CampaignStatus[] = ['ACTIVE', 'PAUSED', 'DRAFT', 'ARCHIVED', 'ERROR'];
const CURRENCIES: MarketingCampaign['currencyCode'][] = ['EUR', 'USD', 'GBP'];

const ADJECTIVES = [
  'Summer',
  'Winter',
  'Black Friday',
  'Spring',
  'Cyber Monday',
  'Holiday',
  'Back-to-School',
  'Q1',
  'Q2',
  'Q3',
  'Q4',
  'Localized',
  'Global',
  'Retargeting',
  'Lookalike',
];
const NOUNS = [
  'Awareness',
  'Conversion',
  'Traffic',
  'Engagement',
  'Lead Gen',
  'Reach',
  'App Install',
  'Catalog Sales',
  'Brand Lift',
  'Video Views',
];
const PEOPLE = [
  'A. Carter',
  'M. Tanaka',
  'L. Schmidt',
  'P. Dupont',
  'S. Rossi',
  "K. O'Connor",
  'R. Mendez',
  'J. Patel',
  'N. Andersson',
  'T. Yilmaz',
];

// xfnv1a-style seeded hash; produces a stable float in [0, 1) for each integer index.
const seeded = (i: number): number => {
  let h = 2166136261 ^ i;
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

const pick = <T>(arr: T[], r: number): T => arr[Math.floor(r * arr.length) % arr.length];

const addDays = (base: Date, days: number): Date => new Date(base.getTime() + days * 86400_000);

const descriptionFor = (channel: CampaignChannel, status: CampaignStatus, i: number): string => {
  const beats = [
    `Driving ${channel} engagement across priority segments`,
    `Optimizing ${channel} creatives weekly for incremental lift`,
    `Long-tail ${channel} retargeting with refreshed audiences`,
    `Awareness push focused on ${channel} discovery surfaces`,
    `Performance refresh ${i % 12 === 0 ? 'post-holiday' : 'mid-quarter'} for ${channel}`,
  ];
  const tone =
    status === 'PAUSED'
      ? ' (paused while pending creative review)'
      : status === 'ARCHIVED'
        ? ' — archived; retained for reporting'
        : status === 'ERROR'
          ? ' — failed to deliver, investigate ad account'
          : status === 'DRAFT'
            ? ' — draft, not yet launched'
            : '';
  return `${beats[i % beats.length]}${tone}.`;
};

// Anchor "now" so successive imports during the same JS lifetime are deterministic.
const NOW = new Date('2025-09-15T12:00:00Z');

export const CAMPAIGN_DATA: MarketingCampaign[] = Array.from({ length: COUNT }, (_, i) => {
  const r1 = seeded(i * 3 + 1);
  const r2 = seeded(i * 3 + 2);
  const r3 = seeded(i * 3 + 3);

  const channel = pick(CHANNELS, r1);
  const status = pick(STATUSES, r2);
  const budget = Math.round((500 + r1 * 19_500) / 50) * 50;
  const utilization = status === 'DRAFT' ? 0 : 0.05 + r2 * 0.95;
  const spend = Math.round(budget * utilization);
  const impressions = Math.round(1_000 + r3 * 999_000);
  const ctr = 0.005 + r3 * 0.085;
  const clicks = Math.round(impressions * ctr);
  const startOffsetDays = -Math.floor(r1 * 365);
  const endOffsetDays = status === 'ARCHIVED' ? -Math.floor(r2 * 30) : Math.floor(r2 * 120);

  // Scope distribution: ~33% global, ~40% business, ~27% location.
  const scopeRoll = r3;
  const businessId = scopeRoll < 0.33 ? null : scopeRoll < 0.73 ? 100 + Math.floor(r1 * 12) : 100 + Math.floor(r1 * 12);
  const locationId = scopeRoll < 0.73 ? null : 9_000 + Math.floor(r2 * 25);

  return {
    id: i + 1,
    name: `${pick(ADJECTIVES, r1)} ${pick(NOUNS, r2)} #${i + 1}`,
    description: descriptionFor(channel, status, i),
    channel,
    status,
    isFeatured: r1 < 0.18,
    budget,
    spend,
    impressions,
    clicks,
    ctr,
    currencyCode: pick(CURRENCIES, r1),
    previewImageUrl: r2 < 0.7 ? `https://picsum.photos/seed/campaign-${i}/64/40` : null,
    startDate: addDays(NOW, startOffsetDays).toISOString(),
    endDate: status === 'DRAFT' ? null : addDays(NOW, endOffsetDays).toISOString(),
    updatedAt: addDays(NOW, -Math.floor(r3 * 30)).toISOString(),
    ownerName: pick(PEOPLE, r1),
    businessId,
    locationId,
  } satisfies MarketingCampaign;
});

export const EMPTY_DATA: MarketingCampaign[] = [];
export const SINGLE_PAGE_DATA: MarketingCampaign[] = CAMPAIGN_DATA.slice(0, 7);
