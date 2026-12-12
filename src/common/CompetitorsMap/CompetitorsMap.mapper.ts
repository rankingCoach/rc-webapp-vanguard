import { CompetitorMapItem } from '@common/CompetitorsMap/CompetitorsMap.slice';
import {
  isOwnLocationRanked,
  type CompetitorsMapCompetitor as LocationCompetitor,
  type OwnLocationRankState,
} from '@common/CompetitorsMap/CompetitorsMap.types';
import { uuidv4 } from '@helpers/generate-uid';
import { hostWritingStyle, translationService } from '@services/translation.service';

export const hasCompetitorCoordinates = ({ lat, lng }: Pick<CompetitorMapItem, 'lat' | 'lng'>): boolean =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  Math.abs(lat) <= 90 &&
  Math.abs(lng) <= 180 &&
  // The data uses (0, 0) for unavailable coordinates.
  !(lat === 0 && lng === 0);

// The backend names the own row; this keeps it from ever rendering a blank title if every name is empty.
const getCompanyName = (item: LocationCompetitor): string =>
  item?.company?.legalEntity?.fullName?.trim() ||
  item?.company?.doingBusinessAsName?.trim() ||
  (item?.isOwnLocation ? translationService.get('your business', undefined, undefined, hostWritingStyle()).value : '');

export const mapCompetitors = (
  competitorsUnmapped: LocationCompetitor[],
  ownLocationRankState?: OwnLocationRankState | string | null,
): CompetitorMapItem[] => {
  const result: CompetitorMapItem[] = [];
  const ownLocationRanked = isOwnLocationRanked(ownLocationRankState);

  competitorsUnmapped.map((item, index) => {
    const logoUrl = (item?.mediaItems?.elements ?? [])?.filter((item) => item.scope === 'PHOTO')[0]?.publicUrl;
    const primaryCategoryName =
      item?.categories?.elements && item?.categories?.elements.length ? item.categories.elements[0].name : undefined;

    result.push({
      index: index,
      id: item.externalId ?? uuidv4(),
      position: item.isOwnLocation && !ownLocationRanked ? null : index + 1,
      rating: item.reputation?.averageRating ?? 0,
      reviewsCount: item.reputation?.totalReviews ?? 0,
      imageUrl: logoUrl ?? undefined,
      categoryName: primaryCategoryName ?? undefined,
      formattedAddress: item.address?.formattedAddress ?? undefined,
      cityName: item.address?.city?.name ?? undefined,
      companyName: getCompanyName(item),
      isOwnLocation: !!item.isOwnLocation,
      lat: item.address?.geoPoint?.lat ?? Number.NaN,
      lng: item.address?.geoPoint?.lng ?? Number.NaN,
    });
  });

  return result;
};

export const getOwnBusiness = (competitors: CompetitorMapItem[]): CompetitorMapItem | undefined => {
  let result: CompetitorMapItem | undefined;

  competitors.map((item) => {
    if (item.isOwnLocation) {
      result = item;
    }
  });

  if (result === undefined) {
    console.error('CompetitorsMap | Own business not found in competitors list', competitors);
  }

  return result;
};
