/**
 * rc-webapp's DDD location models as Discrepancy.tsx passes them (W3 tree, models/ddd/App/Domain/Presence/Entities/
 * Locations): the fields the views read plus the ones that clash, nullability verbatim. Type-checked under rc's strict
 * settings by scripts/_rc-model-props.spec.ts; never bundled.
 */
import { LocationCategoriesList } from '../../src/common/LocationCategoriesList/LocationCategoriesList';
import { LocationServiceAreasList } from '../../src/common/LocationServiceAreasList/LocationServiceAreasList';

type GoogleCategory = { name?: string | null; id?: number | null; objectType: string | null };
type LocationCategory = {
  categoryId?: number | null;
  category?: GoogleCategory | null;
  priority?: number | null;
  objectType: string | null;
  id?: number | null;
};
type LocationCategories = {
  primary?: GoogleCategory | null;
  elements?: LocationCategory[];
  objectType: string | null;
};
type ServiceArea = { name?: string | null; googlePlaceId?: string; objectType: string | null };
type LocationServiceArea = {
  locationId?: number | null;
  serviceAreaId?: number | null;
  serviceArea?: ServiceArea | null;
  objectType: string | null;
  id?: number | null;
};
type LocationServiceAreas = {
  elements?: LocationServiceArea[];
  serviceAreaType?: string | null;
  objectType: string | null;
};

declare const categories: LocationCategories;
declare const serviceAreas: LocationServiceAreas | undefined;

export const RcDiscrepancyUsage = () => (
  <>
    <LocationCategoriesList categories={categories} />
    <LocationServiceAreasList serviceAreas={serviceAreas} />
  </>
);
