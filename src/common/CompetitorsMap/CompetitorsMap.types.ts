/** The competitor fields the map reads (rc-webapp: swagger `LocationCompetitor`, structurally assignable). */
export type CompetitorsMapCompetitor = {
  externalId?: string | null;
  isOwnLocation?: boolean | null;
  company?: {
    legalEntity?: { fullName?: string | null } | null;
    doingBusinessAsName?: string | null;
  } | null;
  mediaItems?: { elements?: { scope?: string | null; publicUrl?: string | null }[] | null } | null;
  categories?: { elements?: { name?: string | null }[] | null } | null;
  reputation?: { averageRating?: number | null; totalReviews?: number | null } | null;
  address?: {
    formattedAddress?: string | null;
    city?: { name?: string | null } | null;
    geoPoint?: { lat?: number | null; lng?: number | null } | null;
  } | null;
};

/** rc-webapp: swagger `LocationCompetitorsOwnLocationRankStateStrict`. */
export const CompetitorsMapOwnLocationRankState = {
  RANKED: 'RANKED',
  NOT_IN_TOP: 'NOT_IN_TOP',
  CALCULATING: 'CALCULATING',
  NOT_ENOUGH_REVIEWS: 'NOT_ENOUGH_REVIEWS',
} as const;

export type OwnLocationRankState =
  (typeof CompetitorsMapOwnLocationRankState)[keyof typeof CompetitorsMapOwnLocationRankState];

// A missing state comes from a competitors set cached before the state existed: its rank is shown as before. Any other
// state than RANKED, including one this view does not know yet (rc-webapp's generated model types it as a plain string),
// is not ranked.
export const isOwnLocationRanked = (ownLocationRankState?: OwnLocationRankState | string | null): boolean =>
  !ownLocationRankState || ownLocationRankState === CompetitorsMapOwnLocationRankState.RANKED;

/** The image-capture readiness of an email render (rc-webapp: ddd-agents `WidgetImageReadinessContext`). */
export type CompetitorsMapImageReadiness = {
  fail: (code: 'MAP_SDK_LOAD_FAILED' | 'MAP_COORDINATES_MISSING') => void;
};
