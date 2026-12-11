export type CampaignChannel = 'google' | 'facebook' | 'instagram' | 'linkedin' | 'tiktok' | 'x';
export type CampaignStatus = 'ACTIVE' | 'PAUSED' | 'DRAFT' | 'ARCHIVED' | 'ERROR';

export interface MarketingCampaign {
  id: number;
  name: string;
  description: string;
  channel: CampaignChannel;
  status: CampaignStatus;
  isFeatured: boolean;
  budget: number;
  spend: number;
  impressions: number;
  clicks: number;
  ctr: number;
  currencyCode: 'EUR' | 'USD' | 'GBP';
  previewImageUrl: string | null;
  startDate: string;
  endDate: string | null;
  updatedAt: string;
  ownerName: string;
  businessId: number | null;
  locationId: number | null;
}
