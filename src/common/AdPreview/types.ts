interface AdPreviewFields {
  headline1: string;
  headline2: string;
  headline3?: string;
  description1: string;
  description2?: string;
  domain: string;
  path1?: string;
  path2?: string;
}

export type AdProp = AdPreviewFields & { highlightedProp?: keyof AdPreviewFields };

export interface AdPreviewAsset {
  id?: string;
  type?: string;
  data?: {
    callPhoneNumber?: string;
    calloutText?: string;
    sitelinkText?: string;
    sitelinkDescription?: string;
    sitelinkDescription2?: string;
    address?: string;
  };
}

export interface AssetsProp {
  assetsList: readonly AdPreviewAsset[];
  mobileView?: boolean;
  highlightedProp?: string;
  highlightedAssetId?: string;
  localAddress?: string;
}
