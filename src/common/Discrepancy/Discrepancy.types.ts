import type { OpeningHoursDayIntervalType } from '@common/OpeningTimes/OpeningTimes';

/** The swagger `ListingDataDivergencyType` values (rc-webapp `ListingDataDivergency`). */
export const DiscrepancyDivergencyType = {
  POSTAL_ADDRESS: 'POSTAL_ADDRESS',
  COMPANY: 'COMPANY',
  WEBSITE: 'WEBSITE',
  DESCRIPTION: 'DESCRIPTION',
  CONTACTINFOS: 'CONTACTINFOS',
  KEYWORDS: 'KEYWORDS',
  OPENINGHOURS: 'OPENINGHOURS',
  CATEGORIES: 'CATEGORIES',
  LOCATIONSERVICEAREAS: 'LOCATIONSERVICEAREAS',
  SOCIALMEDIALINKS: 'SOCIALMEDIALINKS',
  BUSINESSTYPE: 'BUSINESSTYPE',
  PHOTOS: 'PHOTOS',
};

/** A listing data divergency (rc-webapp passes its swagger `ListingDataDivergency` as it is). */
export type DiscrepancyDivergency = {
  type?: string | null;
  dataOnLocation?: unknown;
  dataOnDirectory?: unknown;
};

/** The swagger `PhoneNumberType` values. */
export const DiscrepancyPhoneNumberType = { PHONE: 'PHONE' };

/** The swagger `PhoneNumberScope` values. */
export const DiscrepancyPhoneNumberScope = {
  PHONE: 'PHONE',
  MOBILEPHONE: 'MOBILEPHONE',
  ADDITIONALPHONE: 'ADDITIONALPHONE',
  FAX: 'FAX',
  WHATSAPP: 'WHATSAPP',
  SMS: 'SMS',
};

/** The swagger `EmailScope` values. */
export const DiscrepancyEmailScope = { BUSINESS: 'BUSINESS', REPORTS: 'REPORTS', INVOICE: 'INVOICE' };

/** The swagger `LocationServiceAreasServiceAreaType` values (also a business type's `type`). */
export const DiscrepancyServiceAreaType = {
  BUSINESS_TYPE_UNSPECIFIED: 'BUSINESS_TYPE_UNSPECIFIED',
  CUSTOMER_LOCATION_ONLY: 'CUSTOMER_LOCATION_ONLY',
  CUSTOMER_AND_BUSINESS_LOCATION: 'CUSTOMER_AND_BUSINESS_LOCATION',
};

/** The fields of each divergency's data the view reads (swagger Company, ContactInfos, Website, …). */
export type DiscrepancyCompany = { doingBusinessAsName?: string | null };
export type DiscrepancyContactInfos = {
  elements?: { type?: string | null; scope?: string | null; value?: string | null }[] | null;
};
export type DiscrepancyWebsite = {
  domain?: { needsWww?: boolean | null; name?: string | null; path?: string | null } | null;
};
export type DiscrepancyDescription = { long?: string | null; short?: string | null };
export type DiscrepancyOpeningHours = {
  alwaysOpen?: boolean | null;
  noHoursAvailable?: boolean | null;
  openingHours?: {
    elements?:
      | {
          dayOfWeek?: string | null;
          openAllDay?: boolean | null;
          open?: boolean | null;
          elements?: Partial<Record<keyof OpeningHoursDayIntervalType, string | null>>[] | null;
        }[]
      | null;
  } | null;
};
export type DiscrepancyPostalAddress = { formattedAddress?: string | null };
export type DiscrepancySocialMediaLinks = { elements?: { network?: string | null; url?: string | null }[] | null };
export type DiscrepancyBusinessType = { type?: string | null };
